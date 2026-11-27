// 整合測試：對「本機」Supabase（npm run db:start）執行 repo 與 realtime。
// 不在預設的 npm test 中；執行：npm run test:integration
// 只連線到 localhost（從 npx supabase status 取得 URL 與 publishable key），絕不連線到遠端。
// 會在本機資料庫新增測試用的 links（結束時 soft delete），並暫時切換 app_settings.read_only。
import { execFileSync } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'
import { QueryClient } from '@tanstack/react-query'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type { Row } from '@/schema'
import { subscribeToChanges } from './realtime'
import { createRepo } from './repo'

function localTarget() {
  const out = execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8' })
  const status = JSON.parse(out.slice(out.indexOf('{')))
  const url: string = status.API_URL
  const key: string = status.PUBLISHABLE_KEY ?? status.ANON_KEY
  if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) {
    throw new Error(`拒絕執行：API_URL 不是本機（${url}）`)
  }
  if (!key.startsWith('sb_publishable_')) throw new Error('只能使用 publishable key')
  return { url, key }
}

/** 以 postgres 身分在本機 DB 執行 SQL（只用來切換唯讀開關） */
function psql(sql: string) {
  execFileSync('docker', [
    'exec',
    'supabase_db_egypt-travel',
    'psql',
    '-U',
    'postgres',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    sql,
  ])
}

const { url, key } = localTarget()
const client = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})
const repo = createRepo(client, { isOnline: () => true })
let tripId = ''
const created: Row<'links'>[] = []

beforeAll(async () => {
  const trips = await repo.list('trips')
  expect(trips.length).toBe(1)
  tripId = trips[0]!.id
})

afterAll(async () => {
  psql('update public.app_settings set read_only = false where id = 1')
  for (const row of created) {
    const latest = await repo.get('links', row.id)
    if (latest && !latest.deleted_at) await repo.softDelete('links', row.id, latest.version)
  }
  await client.removeAllChannels()
})

async function newLink(title: string) {
  const row = await repo.insert('links', {
    trip_id: tripId,
    title,
    url: 'https://example.com/integration',
  })
  created.push(row)
  return row
}

describe('repo × 本機 Supabase', () => {
  it('讀取 seed：18 天、14 個區域、app_settings', async () => {
    const days = await repo.list('days')
    expect(days.map((d) => d.day_number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 18 }, (_, i) => i + 1),
    )
    expect((await repo.list('regions')).length).toBe(14)
    expect((await repo.getAppSettings())?.read_only).toBe(false)
  })

  it('insert → version 1；update 帶正確 version → version + 1', async () => {
    const row = await newLink('整合測試')
    expect(row.version).toBe(1)
    const updated = await repo.update('links', row.id, { title: '整合測試（改）' }, 1)
    expect(updated.version).toBe(2)
    expect(updated.title).toBe('整合測試（改）')
  })

  it('舊 version → version_conflict（附最新內容），資料不變', async () => {
    const row = await newLink('衝突測試')
    await repo.update('links', row.id, { notes: '別人先改' }, 1)
    const err = await repo.update('links', row.id, { notes: '我的' }, 1).catch((e) => e)
    expect(err.kind).toBe('version_conflict')
    expect(err.latest.version).toBe(2)
    expect((await repo.get('links', row.id))?.notes).toBe('別人先改')
  })

  it('softDelete / undelete 經由 update，list 預設排除已刪除', async () => {
    const row = await newLink('刪除測試')
    const deleted = await repo.softDelete('links', row.id, 1)
    expect(deleted.deleted_at).not.toBeNull()
    expect((await repo.list('links')).some((r) => r.id === row.id)).toBe(false)
    expect((await repo.list('links', { deleted: 'only' })).some((r) => r.id === row.id)).toBe(true)
    const restored = await repo.undelete('links', row.id, deleted.version)
    expect(restored.deleted_at).toBeNull()
    expect(restored.version).toBe(3)
  })

  it('duplicate、reorder', async () => {
    const a = await newLink('排序 A')
    const copy = await repo.duplicate('links', a)
    created.push(copy)
    expect(copy.title).toBe('排序 A（複本）')
    expect(copy.code).toBeNull()
    expect(copy.sort_order).toBe(a.sort_order + 1)
    const [moved] = await repo.reorder('links', [a, copy], 1, 0)
    expect(moved?.id).toBe(copy.id)
    expect(moved!.sort_order).toBeLessThan(a.sort_order)
  })

  it('DB 錯誤對應：幣別不在 supported_currencies → validation', async () => {
    const activity = (await repo.list('activities'))[0]!
    const err = await repo
      .insert('prices', {
        trip_id: tripId,
        activity_id: activity.id,
        price_type: 'estimate',
        amount: 1,
        currency: 'JPY',
        unit: 'per_person',
      })
      .catch((e) => e)
    expect(err.kind).toBe('validation')
    expect(err.code).toBe('23514')
  })

  it('anon 直接呼叫 DELETE 不會刪除任何資料（權限保護）', async () => {
    const row = await newLink('DELETE 測試')
    await client.from('links').delete().eq('id', row.id)
    expect(await repo.get('links', row.id)).not.toBeNull()
  })

  it('唯讀開關 → read_only', async () => {
    const row = await newLink('唯讀測試')
    psql('update public.app_settings set read_only = true where id = 1')
    try {
      expect((await repo.getAppSettings())?.read_only).toBe(true)
      const err = await repo.update('links', row.id, { title: 'x' }, 1).catch((e) => e)
      expect(err.kind).toBe('read_only')
    } finally {
      psql('update public.app_settings set read_only = false where id = 1')
    }
  })

  it('realtime：其他人修改後 invalidate 對應的 query', async () => {
    const row = await newLink('realtime 測試')
    const qc = new QueryClient()
    const spy = vi.spyOn(qc, 'invalidateQueries')
    let unsubscribe = () => {}
    await new Promise<void>((resolve) => {
      unsubscribe = subscribeToChanges(client, qc, (s) => s === 'SUBSCRIBED' && resolve())
    })
    await new Promise((r) => setTimeout(r, 1000))
    await repo.update('links', row.id, { notes: 'realtime' }, row.version)
    await vi.waitFor(() => expect(spy).toHaveBeenCalledWith({ queryKey: ['db', 'links'] }), {
      timeout: 8000,
    })
    unsubscribe()
  }, 15000)
})
