import { describe, expect, it, vi } from 'vitest'
import { RepoError, describeError, toRepoError } from './errors'
import { createRepo, withCopySuffix, type DbClient } from './repo'
import { schemas } from '@/schema'

// ---------------------------------------------------------------------------
// mock supabase client：記錄每次 from(table) 之後呼叫的所有方法，await 時依序回傳 responses
// ---------------------------------------------------------------------------
type Op = [method: string, args: unknown[]]
interface Call {
  table: string
  ops: Op[]
}
interface Response {
  data?: unknown
  error?: { message?: string; code?: string; hint?: string; details?: string } | null
  status?: number
}

function mockClient(responses: (Response | Error)[]) {
  const calls: Call[] = []
  const queue = [...responses]
  const from = vi.fn((table: string) => {
    const call: Call = { table, ops: [] }
    calls.push(call)
    const builder: unknown = new Proxy(
      {},
      {
        get(_target, prop) {
          if (prop === 'then') {
            const next = queue.shift()
            return (resolve: (v: unknown) => void, reject: (e: unknown) => void) => {
              if (next instanceof Error) return Promise.reject(next).then(resolve, reject)
              const res = next ?? { data: null, error: null, status: 200 }
              return Promise.resolve({
                data: res.data ?? null,
                error: res.error ?? null,
                status: res.status ?? 200,
              }).then(resolve, reject)
            }
          }
          return (...args: unknown[]) => {
            call.ops.push([String(prop), args])
            return builder
          }
        },
      },
    )
    return builder
  })
  return { client: { from } as unknown as DbClient, calls }
}

const methods = (call: Call | undefined) => call?.ops.map(([m]) => m) ?? []
const argsOf = (call: Call | undefined, method: string) =>
  call?.ops.filter(([m]) => m === method).map(([, a]) => a) ?? []

const TRIP_ID = 'e921dab6-1b59-5539-ad0d-d4f36c3404aa'
const ID = '8f8cd4bc-1d0a-4a43-9c67-0f2b5a3c2e11'
const online = { isOnline: () => true }

const linkRow = (over: Record<string, unknown> = {}) => ({
  id: ID,
  trip_id: TRIP_ID,
  code: 'link-1',
  sort_order: 1,
  status: 'planned',
  notes: null,
  source_id: null,
  source_pages: null,
  version: 3,
  created_at: '2026-11-28T00:00:00+00:00',
  updated_at: '2026-11-28T00:00:00+00:00',
  deleted_at: null,
  title: '官方網站',
  url: 'https://example.com',
  category: null,
  region_id: null,
  ...over,
})

// ---------------------------------------------------------------------------
describe('repo.update', () => {
  it('帶 expectedVersion：update … eq(id) eq(version) 並回傳新的列', async () => {
    const { client, calls } = mockClient([{ data: [linkRow({ version: 4, title: '新標題' })] }])
    const repo = createRepo(client, online)
    const row = await repo.update('links', ID, { title: '新標題' }, 3)

    expect(row.version).toBe(4)
    const call = calls[0]
    expect(call?.table).toBe('links')
    expect(argsOf(call, 'update')).toEqual([[{ title: '新標題' }]])
    expect(argsOf(call, 'eq')).toEqual([
      ['id', ID],
      ['version', 3],
    ])
    expect(methods(call)).not.toContain('delete')
  })

  it('沒有 expectedVersion 時不送出', async () => {
    const { client, calls } = mockClient([])
    const repo = createRepo(client, online)
    // @ts-expect-error expectedVersion 是必要參數
    await expect(repo.update('links', ID, { title: 'x' })).rejects.toMatchObject({
      kind: 'validation',
    })
    await expect(repo.update('links', ID, { title: 'x' }, 0)).rejects.toMatchObject({
      kind: 'validation',
    })
    expect(calls).toHaveLength(0)
  })

  it('不可手動設定 version / created_at / updated_at', async () => {
    const { client, calls } = mockClient([])
    const repo = createRepo(client, online)
    for (const key of ['version', 'created_at', 'updated_at']) {
      const err = await repo
        .update('links', ID, { title: 'x', [key]: 9 } as never, 3)
        .catch((e: unknown) => e)
      expect(err).toBeInstanceOf(RepoError)
      expect((err as RepoError).kind).toBe('validation')
      expect((err as RepoError).issues[0]?.path).toBe(key)
    }
    expect(calls).toHaveLength(0)
  })

  it('不可透過 update 修改 id、code、deleted_at（Patch 是 strict）', async () => {
    const { client, calls } = mockClient([])
    const repo = createRepo(client, online)
    for (const key of ['id', 'code', 'deleted_at', 'trip_id']) {
      await expect(repo.update('links', ID, { [key]: null } as never, 3)).rejects.toMatchObject({
        kind: 'validation',
      })
    }
    expect(calls).toHaveLength(0)
  })

  it('用 Zod 驗證欄位：不合法時不送出', async () => {
    const { client, calls } = mockClient([])
    const repo = createRepo(client, online)
    await expect(repo.update('links', ID, { url: 'ftp://x' }, 3)).rejects.toMatchObject({
      kind: 'validation',
      issues: [{ path: 'url' }],
    })
    await expect(repo.update('links', ID, { title: '' }, 3)).rejects.toMatchObject({
      kind: 'validation',
    })
    await expect(repo.update('links', ID, {}, 3)).rejects.toMatchObject({ kind: 'validation' })
    expect(calls).toHaveLength(0)
  })

  it('影響 0 筆且資料仍存在 → version_conflict，附上最新內容', async () => {
    const latest = linkRow({ version: 5, title: '別人改的' })
    const { client, calls } = mockClient([{ data: [] }, { data: latest }])
    const repo = createRepo(client, online)
    const err = (await repo.update('links', ID, { title: '我的' }, 3).catch((e) => e)) as RepoError

    expect(err).toBeInstanceOf(RepoError)
    expect(err.kind).toBe('version_conflict')
    expect(err.latest).toEqual(latest)
    expect(calls).toHaveLength(2)
    expect(methods(calls[1])).toEqual(['select', 'eq', 'maybeSingle'])
  })

  it('影響 0 筆且資料不存在 → not_found', async () => {
    const { client } = mockClient([{ data: [] }, { data: null }])
    const repo = createRepo(client, online)
    await expect(repo.update('links', ID, { title: 'x' }, 3)).rejects.toMatchObject({
      kind: 'not_found',
    })
  })

  it('離線時不送出寫入', async () => {
    const { client, calls } = mockClient([])
    const repo = createRepo(client, { isOnline: () => false })
    await expect(repo.update('links', ID, { title: 'x' }, 3)).rejects.toMatchObject({
      kind: 'network',
    })
    await expect(repo.softDelete('links', ID, 3)).rejects.toMatchObject({ kind: 'network' })
    expect(calls).toHaveLength(0)
  })

  it('沒有設定 Supabase 時回傳 not_configured', async () => {
    const repo = createRepo(null, online)
    await expect(repo.list('links')).rejects.toMatchObject({ kind: 'not_configured' })
    await expect(repo.update('links', ID, { title: 'x' }, 1)).rejects.toMatchObject({
      kind: 'not_configured',
    })
  })
})

// ---------------------------------------------------------------------------
describe('repo.softDelete / undelete', () => {
  const fixedNow = new Date('2026-11-28T10:00:00.000Z')

  it('softDelete = update set deleted_at（帶 version），絕不呼叫 delete', async () => {
    const { client, calls } = mockClient([{ data: [linkRow({ version: 4, deleted_at: 'x' })] }])
    const repo = createRepo(client, { ...online, now: () => fixedNow })
    await repo.softDelete('links', ID, 3)

    const call = calls[0]
    expect(methods(call)).toEqual(['update', 'eq', 'eq', 'select'])
    expect(methods(call)).not.toContain('delete')
    expect(argsOf(call, 'update')).toEqual([[{ deleted_at: '2026-11-28T10:00:00.000Z' }]])
    expect(argsOf(call, 'eq')).toEqual([
      ['id', ID],
      ['version', 3],
    ])
  })

  it('softDelete 版本衝突時回傳 version_conflict', async () => {
    const { client } = mockClient([{ data: [] }, { data: linkRow({ version: 9 }) }])
    const repo = createRepo(client, online)
    await expect(repo.softDelete('links', ID, 3)).rejects.toMatchObject({
      kind: 'version_conflict',
    })
  })

  it('undelete = update set deleted_at = null（帶 version）', async () => {
    const { client, calls } = mockClient([{ data: [linkRow({ version: 5 })] }])
    const repo = createRepo(client, online)
    await repo.undelete('links', ID, 4)
    expect(argsOf(calls[0], 'update')).toEqual([[{ deleted_at: null }]])
    expect(argsOf(calls[0], 'eq')).toContainEqual(['version', 4])
    expect(methods(calls[0])).not.toContain('delete')
  })

  it('repo 沒有任何 hard delete 的方法', () => {
    const repo = createRepo(null)
    expect(Object.keys(repo)).not.toContain('delete')
    expect(Object.keys(repo).some((k) => /remove|destroy|hardDelete/i.test(k))).toBe(false)
  })
})

// ---------------------------------------------------------------------------
describe('repo.list / get', () => {
  it('預設排除已刪除資料，依 sort_order、created_at、id 排序', async () => {
    const { client, calls } = mockClient([{ data: [linkRow()] }])
    const repo = createRepo(client, online)
    const rows = await repo.list('links', { eq: { region_id: null, category: 'x' } })
    expect(rows).toHaveLength(1)
    expect(argsOf(calls[0], 'is')).toEqual([
      ['deleted_at', null],
      ['region_id', null],
    ])
    expect(argsOf(calls[0], 'eq')).toEqual([['category', 'x']])
    expect(argsOf(calls[0], 'order').map((a) => a[0])).toEqual(['sort_order', 'created_at', 'id'])
    expect(argsOf(calls[0], 'range')).toEqual([[0, 999]])
  })

  it('垃圾桶：deleted = only', async () => {
    const { client, calls } = mockClient([{ data: [] }])
    await createRepo(client, online).list('links', { deleted: 'only' })
    expect(argsOf(calls[0], 'not')).toEqual([['deleted_at', 'is', null]])
    // 依伺服器時間（updated_at）排序，不依瀏覽器時鐘產生的 deleted_at
    expect(argsOf(calls[0], 'order')[0]).toEqual(['updated_at', { ascending: false }])
    expect(argsOf(calls[0], 'order').map((a) => a[0])).not.toContain('deleted_at')
  })

  it('prices 沒有 sort_order：只依 created_at、id 排序', async () => {
    const { client, calls } = mockClient([{ data: [] }])
    await createRepo(client, online).list('prices')
    expect(argsOf(calls[0], 'order').map((a) => a[0])).toEqual(['created_at', 'id'])
  })

  it('超過 1000 筆時分頁讀取', async () => {
    const page1 = Array.from({ length: 1000 }, (_, i) => linkRow({ id: String(i) }))
    const { client, calls } = mockClient([{ data: page1 }, { data: [linkRow({ id: 'last' })] }])
    const rows = await createRepo(client, online).list('links')
    expect(rows).toHaveLength(1001)
    expect(calls.map((c) => argsOf(c, 'range')[0])).toEqual([
      [0, 999],
      [1000, 1999],
    ])
  })

  it('讀取時網路失敗 → network', async () => {
    const { client } = mockClient([
      { error: { message: 'TypeError: Failed to fetch', code: '' }, status: 0 },
    ])
    await expect(createRepo(client, online).list('days')).rejects.toMatchObject({
      kind: 'network',
    })
  })

  it('request 本身 reject → network', async () => {
    const { client } = mockClient([new TypeError('Failed to fetch')])
    await expect(createRepo(client, online).get('days', ID)).rejects.toMatchObject({
      kind: 'network',
    })
  })
})

// ---------------------------------------------------------------------------
describe('repo.insert', () => {
  it('用 Insert schema 驗證後送出 insert … select().single()', async () => {
    const { client, calls } = mockClient([{ data: linkRow({ version: 1 }) }])
    const repo = createRepo(client, online)
    await repo.insert('links', { trip_id: TRIP_ID, title: '官網', url: 'https://x.y' })
    expect(methods(calls[0])).toEqual(['insert', 'select', 'single'])
    expect(argsOf(calls[0], 'insert')).toEqual([
      [{ trip_id: TRIP_ID, title: '官網', url: 'https://x.y' }],
    ])
  })

  it('不可帶 version / created_at / updated_at', async () => {
    const { client, calls } = mockClient([])
    const repo = createRepo(client, online)
    await expect(
      repo.insert('links', {
        trip_id: TRIP_ID,
        title: 'x',
        url: 'https://x.y',
        version: 1,
      } as never),
    ).rejects.toMatchObject({ kind: 'validation' })
    expect(calls).toHaveLength(0)
  })

  it('價格規則：剛好一個項目、歷史價格必須有 quoted_at 且不可 verified', async () => {
    const { client, calls } = mockClient([])
    const repo = createRepo(client, online)
    const err = (await repo
      .insert('prices', {
        trip_id: TRIP_ID,
        price_type: 'historical_reference',
        amount: 10,
        currency: 'USD',
        unit: 'per_person',
        verification_status: 'verified',
      })
      .catch((e) => e)) as RepoError
    expect(err.kind).toBe('validation')
    expect(err.issues.map((i) => i.path).sort()).toEqual(
      ['quoted_at', 'transport_id', 'verification_status'].sort(),
    )
    expect(calls).toHaveLength(0)
  })

  it('DB 的錯誤會被轉換（例如唯讀）', async () => {
    const { client } = mockClient([
      {
        error: { code: 'P0001', message: 'site is read-only', hint: 'read_only' },
        status: 400,
      },
    ])
    await expect(
      createRepo(client, online).insert('links', {
        trip_id: TRIP_ID,
        title: 'x',
        url: 'https://x.y',
      }),
    ).rejects.toMatchObject({ kind: 'read_only' })
  })
})

// ---------------------------------------------------------------------------
describe('repo.duplicate', () => {
  it('不沿用 id、code、version、時間欄位；標題加上（複本）；排在原資料之後', async () => {
    const { client, calls } = mockClient([{ data: linkRow({ id: 'new' }) }])
    const repo = createRepo(client, online)
    await repo.duplicate('links', linkRow({ sort_order: 2 }) as never, { nextSortOrder: 3 })
    const [[body]] = argsOf(calls[0], 'insert') as [[Record<string, unknown>]]
    expect(body).toMatchObject({ title: '官方網站（複本）', sort_order: 2.5, trip_id: TRIP_ID })
    for (const k of ['id', 'code', 'version', 'created_at', 'updated_at', 'deleted_at']) {
      expect(body).not.toHaveProperty(k)
    }
  })

  it('最後一筆：sort_order + 1；lodgings 不複製 generated 欄位 nights', async () => {
    const { client, calls } = mockClient([{ data: {} }])
    const lodging = {
      ...linkRow(),
      name: '旅館',
      check_in: '2027-04-01',
      check_out: '2027-04-03',
      nights: 2,
      sort_order: 7,
    }
    for (const k of ['title', 'url', 'category']) delete (lodging as Record<string, unknown>)[k]
    await createRepo(client, online).duplicate('lodgings', lodging as never)
    const [[body]] = argsOf(calls[0], 'insert') as [[Record<string, unknown>]]
    expect(body).toMatchObject({ name: '旅館（複本）', sort_order: 8 })
    expect(body).not.toHaveProperty('nights')
  })

  it('withCopySuffix 在超過長度上限時縮短原標題', () => {
    const schema = schemas.links.fields.title.schema
    const result = withCopySuffix('字'.repeat(200), schema)
    expect([...result]).toHaveLength(200)
    expect(result.endsWith('（複本）')).toBe(true)
  })
})

// ---------------------------------------------------------------------------
describe('repo.reorder', () => {
  const items = [
    { id: 'a', version: 1, sort_order: 1 },
    { id: 'b', version: 1, sort_order: 2 },
    { id: 'c', version: 2, sort_order: 3 },
  ]

  it('只更新被移動的那一筆，取前後的中間值，帶 version', async () => {
    const { client, calls } = mockClient([{ data: [{ id: 'c', version: 3 }] }])
    await createRepo(client, online).reorder('links', items, 2, 0)
    expect(calls).toHaveLength(1)
    expect(argsOf(calls[0], 'update')).toEqual([[{ sort_order: 0 }]])
    expect(argsOf(calls[0], 'eq')).toEqual([
      ['id', 'c'],
      ['version', 2],
    ])
  })

  it('移到中間：(prev + next) / 2', async () => {
    const { client, calls } = mockClient([{ data: [{ id: 'a' }] }])
    await createRepo(client, online).reorder('links', items, 0, 1)
    expect(argsOf(calls[0], 'update')).toEqual([[{ sort_order: 2.5 }]])
  })

  it('間距太小時重新編號（逐筆帶 version）', async () => {
    const tight = [
      { id: 'a', version: 1, sort_order: 1 },
      { id: 'b', version: 4, sort_order: 1 + 1e-7 },
      { id: 'c', version: 2, sort_order: 5 },
    ]
    const { client, calls } = mockClient([{ data: [{ id: 'c' }] }, { data: [{ id: 'b' }] }])
    await createRepo(client, online).reorder('links', tight, 2, 1)
    // 新順序 a, c, b → 1, 2, 3（a 已經是 1，不更新）
    expect(calls.map((c) => [argsOf(c, 'update')[0], argsOf(c, 'eq')])).toEqual([
      [
        [{ sort_order: 2 }],
        [
          ['id', 'c'],
          ['version', 2],
        ],
      ],
      [
        [{ sort_order: 3 }],
        [
          ['id', 'b'],
          ['version', 4],
        ],
      ],
    ])
  })

  it('prices 沒有 sort_order，不能排序', async () => {
    const { client } = mockClient([])
    await expect(createRepo(client, online).reorder('prices', items, 0, 1)).rejects.toMatchObject({
      kind: 'validation',
    })
  })
})

// ---------------------------------------------------------------------------
describe('toRepoError', () => {
  const cases: [string, Parameters<typeof toRepoError>, string][] = [
    [
      '唯讀（P0001 hint read_only）',
      [{ code: 'P0001', message: 'site is read-only', hint: 'read_only' }, 400],
      'read_only',
    ],
    [
      '節流（P0001 hint rate_limited）',
      [{ code: 'P0001', message: 'too many writes', hint: 'rate_limited' }, 400],
      'rate_limited',
    ],
    ['HTTP 429', [{ message: 'Too Many Requests' }, 429], 'rate_limited'],
    [
      '筆數上限（P0001 hint row_cap）',
      [{ code: 'P0001', message: 'row limit reached for links', hint: 'row_cap' }, 400],
      'row_cap',
    ],
    [
      'CHECK constraint',
      [{ code: '23514', message: 'violates check constraint "links_url_check"' }, 400],
      'validation',
    ],
    [
      '幣別不支援',
      [{ code: '23514', message: 'currency…', hint: 'currency_not_supported' }, 400],
      'validation',
    ],
    ['unique', [{ code: '23505', message: 'duplicate key' }, 409], 'validation'],
    ['FK', [{ code: '23503', message: 'fk' }, 409], 'validation'],
    ['型別錯誤', [{ code: '22P02', message: 'invalid input syntax' }, 400], 'validation'],
    ['未知欄位', [{ code: 'PGRST204', message: 'column not found' }, 400], 'validation'],
    ['fetch 失敗', [{ message: 'TypeError: Failed to fetch', code: '' }, 0], 'network'],
    ['503', [{ message: 'Service Unavailable' }, 503], 'network'],
    ['權限', [{ code: '42501', message: 'permission denied' }, 401], 'unknown'],
  ]
  for (const [name, args, kind] of cases) {
    it(name, () => {
      const e = toRepoError(...args)
      expect(e).toBeInstanceOf(RepoError)
      expect(e.kind).toBe(kind)
      expect(describeError(e)).toMatch(/\S/)
    })
  }

  it('describeError 對非 RepoError 回傳通用訊息', () => {
    expect(describeError(new Error('x'))).toBe('發生未預期的錯誤。')
  })
})
