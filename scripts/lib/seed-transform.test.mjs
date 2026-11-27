import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { assertPublicKey, parseDotenv } from './seed-env.mjs'
import {
  DB_COLUMNS,
  REVIEW_PREFIX,
  WRITE_ORDER,
  chunk,
  collectTables,
  dayToDate,
  seedId,
  transformSeeds,
  unionColumns,
  uuidv5,
} from './seed-transform.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')
const DNS = '6ba7b810-9dad-11d1-80b4-00c04fd430c8'

function loadRealSeeds() {
  const dir = path.join(root, 'data', 'seeds')
  const docs = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((file) => ({ file, doc: JSON.parse(readFileSync(path.join(dir, file), 'utf8')) }))
  return collectTables(docs).tables
}

/** 最小可用的 seed：一個 trip、兩個來源 */
function baseTables(extra = {}) {
  return {
    trips: [
      {
        code: 't',
        title: '旅程',
        start_date: '2027-04-01',
        end_date: '2027-04-03',
        base_currency: 'TWD',
        supported_currencies: ['TWD'],
        sources: [{ source: 'SRC-000' }],
      },
    ],
    sources: [
      { code: 'SRC-000', kind: 'organizer_itinerary', title: '主行程' },
      { code: 'SRC-001', kind: 'pdf', title: 'PDF', page_count: 4 },
    ],
    ...extra,
  }
}

describe('uuidv5', () => {
  it('符合已知向量（RFC 4122 DNS namespace）', () => {
    expect(uuidv5('python.org', DNS)).toBe('886313e1-3b8a-5372-9b90-0c9aee199e5d')
    expect(uuidv5('www.example.com', DNS)).toBe('2ed6657d-e927-568b-95e1-2665a8aea6a2')
  })

  it('專案 namespace：<table>:<code>（與 Python uuid.uuid5 結果相同）', () => {
    expect(seedId('trips', 'egypt-2027')).toBe('e921dab6-1b59-5539-ad0d-d4f36c3404aa')
    expect(seedId('days', 'D01')).toBe('e832bb93-91ea-560e-a313-f3edb4437ed9')
    expect(seedId('sources', 'SRC-001')).toBe('061399f1-fd70-5182-aeac-74016ff01d18')
  })

  it('產生 version 5、RFC 4122 variant，且為確定性', () => {
    const id = seedId('prices', 'price-camel-1h')
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(seedId('prices', 'price-camel-1h')).toBe(id)
    expect(seedId('activities', 'price-camel-1h')).not.toBe(id)
  })

  it('拒絕不是 UUID 的 namespace', () => {
    expect(() => uuidv5('x', 'not-a-uuid')).toThrow()
  })
})

describe('dayToDate', () => {
  it('start_date + day_number − 1', () => {
    expect(dayToDate('2027-04-01', 1)).toBe('2027-04-01')
    expect(dayToDate('2027-04-01', 18)).toBe('2027-04-18')
    expect(dayToDate('2027-04-01', 31)).toBe('2027-05-01')
    expect(dayToDate('2028-02-28', 2)).toBe('2028-02-29')
  })
  it('拒絕不正確的輸入', () => {
    expect(() => dayToDate('2027-4-1', 1)).toThrow()
    expect(() => dayToDate('2027-04-01', 0)).toThrow()
    expect(() => dayToDate('2027-04-01', 1.5)).toThrow()
  })
})

describe('collectTables', () => {
  it('支援單表與多表格式，並偵測重複的表', () => {
    const { tables, errors } = collectTables([
      { file: 'a.json', doc: { table: 'trips', records: [{ code: 't' }] } },
      { file: 'b.json', doc: { tables: { days: [], itinerary_items: [] } } },
      { file: 'c.json', doc: { table: 'days', records: [] } },
      { file: 'd.json', doc: { foo: 1 } },
    ])
    expect(Object.keys(tables)).toEqual(['trips', 'days', 'itinerary_items'])
    expect(errors).toHaveLength(2)
  })
})

describe('transformSeeds（單元）', () => {
  it('*_code → *_id、trip_id、sources[] → source_id / source_pages / source_links', () => {
    const { rows, errors, tripId, tripSourceId } = transformSeeds(
      baseTables({
        regions: [
          {
            code: 'cairo',
            name_zh: '開羅',
            visit_status: 'planned',
            sources: [{ source: 'SRC-000' }],
          },
        ],
        attractions: [
          {
            code: 'pyramids',
            name_zh: '金字塔',
            region_code: 'cairo',
            sources: [
              { source: 'SRC-001', pages: [2, 4] },
              { source: 'SRC-000', pages: [] },
            ],
          },
        ],
      }),
    )
    expect(errors).toEqual([])
    expect(tripId).toBe(seedId('trips', 't'))
    expect(tripSourceId).toBe(seedId('sources', 'SRC-000'))
    expect(rows.trips[0]).not.toHaveProperty('source_id')
    expect(rows.trips[0]).not.toHaveProperty('trip_id')
    const a = rows.attractions[0]
    expect(a).toMatchObject({
      id: seedId('attractions', 'pyramids'),
      trip_id: tripId,
      region_id: seedId('regions', 'cairo'),
      source_id: seedId('sources', 'SRC-001'),
      source_pages: [2, 4],
    })
    expect(a).not.toHaveProperty('region_code')
    expect(a).not.toHaveProperty('sources')
    expect(rows.source_links).toEqual([
      {
        id: seedId('source_links', 'attractions:pyramids:SRC-000'),
        trip_id: tripId,
        code: 'attractions:pyramids:SRC-000',
        source_id: seedId('sources', 'SRC-000'),
        ref_table: 'attractions',
        ref_id: a.id,
        pages: null,
        status: 'planned',
      },
    ])
  })

  it('sort_order 未提供時用 seed 陣列中的位置（1 起算），有提供則沿用', () => {
    const { rows, errors } = transformSeeds(
      baseTables({
        attractions: [
          { code: 'a', name_zh: 'A' },
          { code: 'b', name_zh: 'B', sort_order: 10 },
          { code: 'c', name_zh: 'C', sort_order: null },
        ],
        prices: [{ code: 'p', attraction_code: 'a', amount: 1, currency: 'TWD' }],
      }),
    )
    expect(errors).toEqual([])
    expect(rows.attractions.map((r) => r.sort_order)).toEqual([1, 10, 3])
    expect(rows.trips[0].sort_order).toBe(1)
    expect(rows.sources.map((r) => r.sort_order)).toEqual([1, 2])
    // prices 沒有 sort_order 欄位
    expect(rows.prices[0]).not.toHaveProperty('sort_order')
  })

  it('source_links.status 與被連結紀錄相同；沒有 status 的表用 planned', () => {
    const two = [{ source: 'SRC-001', pages: [1] }, { source: 'SRC-000' }]
    const { rows, errors } = transformSeeds(
      baseTables({
        regions: [{ code: 'r', sources: two }],
        attractions: [
          { code: 'cand', name_zh: 'A', status: 'candidate', sources: two },
          { code: 'tent', name_zh: 'B', status: 'tentative', sources: two },
          { code: 'none', name_zh: 'C', sources: two },
        ],
        prices: [{ code: 'p', attraction_code: 'cand', amount: 1, currency: 'TWD', sources: two }],
      }),
    )
    expect(errors).toEqual([])
    const status = Object.fromEntries(
      rows.source_links.map((l) => [l.code.split(':')[1], l.status]),
    )
    expect(status).toEqual({
      r: 'planned',
      cand: 'candidate',
      tent: 'tentative',
      none: 'planned',
      p: 'planned',
    })
  })

  it('依 FK 相依順序輸出，source_links 在最後', () => {
    const { rows } = transformSeeds(
      baseTables({
        vendors: [
          {
            code: 'v',
            name: '業者',
            sources: [{ source: 'SRC-001', pages: [1] }, { source: 'SRC-000' }],
          },
        ],
        regions: [{ code: 'r', sources: [{ source: 'SRC-000' }] }],
      }),
    )
    const order = Object.keys(rows)
    expect(order).toEqual(['trips', 'sources', 'regions', 'vendors', 'source_links'])
    expect(order).toEqual(WRITE_ORDER.filter((t) => order.includes(t)))
  })

  it('日期欄位與陣列由 trip.start_date 推算', () => {
    const { rows, errors } = transformSeeds(
      baseTables({
        days: [{ code: 'D02', day_number: 2, sources: [{ source: 'SRC-000' }] }],
        transports: [
          {
            code: 'tr',
            depart_day: 2,
            arrive_day: 3,
            plan_role: 'primary',
            sources: [{ source: 'SRC-000' }],
          },
        ],
        lodgings: [
          {
            code: 'l',
            name: 'L',
            check_in_day: 1,
            check_out_day: 3,
            sources: [{ source: 'SRC-000' }],
          },
        ],
        activities: [
          { code: 'a', title: 'A', candidate_days: [1, 3], sources: [{ source: 'SRC-000' }] },
        ],
        checklist_items: [
          { code: 'c', title: 'C', day_numbers: [2], sources: [{ source: 'SRC-000' }] },
        ],
      }),
    )
    expect(errors).toEqual([])
    expect(rows.days[0].date).toBe('2027-04-02')
    expect(rows.transports[0]).toMatchObject({
      depart_date: '2027-04-02',
      arrive_date: '2027-04-03',
    })
    expect(rows.lodgings[0]).toMatchObject({ check_in: '2027-04-01', check_out: '2027-04-03' })
    expect(rows.activities[0].candidate_dates).toEqual(['2027-04-01', '2027-04-03'])
    expect(rows.checklist_items[0].dates).toEqual(['2027-04-02'])
  })

  it('_review 附加到 notes；trip 的 year_is_assumed / locale 寫入 notes', () => {
    const tables = baseTables({
      regions: [
        { code: 'r', notes: '原備註', sources: [{ source: 'SRC-000' }], _review: ['A', 'B'] },
      ],
    })
    tables.trips[0].year_is_assumed = true
    tables.trips[0].locale = 'zh-Hant-TW'
    tables.trips[0]._review = ['人數未定']
    const { rows, errors } = transformSeeds(tables)
    expect(errors).toEqual([])
    expect(rows.regions[0].notes).toBe(`原備註\n${REVIEW_PREFIX}A\n${REVIEW_PREFIX}B`)
    expect(rows.trips[0].notes).toBe(`年份 2027 為暫定\n語系：zh-Hant-TW\n${REVIEW_PREFIX}人數未定`)
    expect(rows.trips[0]).not.toHaveProperty('year_is_assumed')
    expect(rows.trips[0]).not.toHaveProperty('locale')
  })

  it('沒有備註時不送 notes 欄位', () => {
    const { rows } = transformSeeds(
      baseTables({ regions: [{ code: 'r', sources: [{ source: 'SRC-000' }] }] }),
    )
    expect(rows.regions[0]).not.toHaveProperty('notes')
  })

  it('related、*_codes 陣列、自我參照', () => {
    const { rows, errors } = transformSeeds(
      baseTables({
        regions: [{ code: 'r1' }, { code: 'r2' }],
        vendors: [{ code: 'v', name: 'V', service_region_codes: ['r1', 'r2'] }],
        attractions: [{ code: 'x', name_zh: 'X' }],
        activities: [{ code: 'a', title: 'A', included_attraction_codes: ['x'], vendor_code: 'v' }],
        prices: [
          {
            code: 'p-usd',
            activity_code: 'a',
            equivalent_of_code: 'p-egp',
            amount: 10,
            currency: 'USD',
          },
          { code: 'p-egp', activity_code: 'a', amount: 500, currency: 'EGP' },
        ],
        checklist_items: [{ code: 'c', title: 'C', related: ['activities:a', 'prices:p-egp'] }],
      }),
    )
    expect(errors).toEqual([])
    expect(rows.vendors[0].service_region_ids).toEqual([
      seedId('regions', 'r1'),
      seedId('regions', 'r2'),
    ])
    expect(rows.activities[0]).toMatchObject({
      included_attraction_ids: [seedId('attractions', 'x')],
      vendor_id: seedId('vendors', 'v'),
    })
    // 被參照的價格排在前面
    expect(rows.prices.map((p) => p.code)).toEqual(['p-egp', 'p-usd'])
    expect(rows.prices[1].equivalent_of_id).toBe(seedId('prices', 'p-egp'))
    expect(rows.checklist_items[0].related).toEqual([
      { table: 'activities', id: seedId('activities', 'a') },
      { table: 'prices', id: seedId('prices', 'p-egp') },
    ])
  })

  it('對不到 DB 欄位的 seed 欄位要報錯（不默默丟掉）', () => {
    const { errors } = transformSeeds(baseTables({ regions: [{ code: 'r', population: 100 }] }))
    expect(errors).toEqual(['regions.r: 欄位 population 在資料庫中沒有對應欄位'])
  })

  it('不可指定由程式或 trigger 產生的欄位', () => {
    const { errors } = transformSeeds(
      baseTables({ regions: [{ code: 'r', id: 'x', version: 3, source_id: 'y', trip_id: 'z' }] }),
    )
    expect(errors).toHaveLength(4)
  })

  it('沒有 status 的表（regions、prices）帶 status 會報錯', () => {
    const { errors } = transformSeeds(baseTables({ regions: [{ code: 'r', status: 'planned' }] }))
    expect(errors).toEqual(['regions.r: 欄位 status 在資料庫中沒有對應欄位'])
  })

  it('參照不存在的代碼要報錯', () => {
    const { errors } = transformSeeds(
      baseTables({
        attractions: [
          { code: 'x', name_zh: 'X', region_code: 'nowhere', sources: [{ source: 'SRC-404' }] },
        ],
      }),
    )
    expect(errors).toEqual([
      'attractions.x: 找不到 regions.nowhere',
      'attractions.x: 找不到 sources.SRC-404',
    ])
  })

  it('不認識的表、seed 直接提供 source_links、days.date 都要報錯', () => {
    const { errors } = transformSeeds(
      baseTables({
        users: [{ code: 'u' }],
        source_links: [{ code: 's' }],
        days: [{ code: 'D01', day_number: 1, date: '2027-04-01' }],
      }),
    )
    expect(errors).toHaveLength(3)
  })

  it('trips 必須剛好一筆', () => {
    expect(transformSeeds({ trips: [] }).errors).toEqual(['trips: 必須剛好有一筆'])
  })
})

describe('transformSeeds（data/seeds 實際資料）', () => {
  const tables = loadRealSeeds()
  const { rows, errors, tripSourceId } = transformSeeds(tables)
  const byCode = (table, code) => rows[table].find((r) => r.code === code)

  it('沒有錯誤，筆數與 seed 相同（212 筆 + source_links）', () => {
    expect(errors).toEqual([])
    const seedTotal = Object.values(tables).reduce((n, r) => n + r.length, 0)
    expect(seedTotal).toBe(212)
    for (const [table, records] of Object.entries(tables))
      expect(rows[table]).toHaveLength(records.length)
    const extraSources = Object.entries(tables)
      .filter(([t]) => t !== 'sources')
      .flatMap(([, r]) => r)
      .reduce((n, r) => n + Math.max(0, (r.sources?.length ?? 0) - 1), 0)
    expect(rows.source_links).toHaveLength(extraSources)
  })

  it('所有 id 唯一，所有欄位都存在於資料庫', () => {
    for (const [table, list] of Object.entries(rows)) {
      expect(new Set(list.map((r) => r.id)).size).toBe(list.length)
      for (const r of list) for (const k of Object.keys(r)) expect(DB_COLUMNS[table]).toContain(k)
    }
  })

  it('D01 = 2027-04-01、D18 = 2027-04-18', () => {
    expect(byCode('days', 'D01').date).toBe('2027-04-01')
    expect(byCode('days', 'D18').date).toBe('2027-04-18')
  })

  it('tr-d12-cairo-siwa-west-bus 的 arrive_date = 2027-04-13', () => {
    expect(byCode('transports', 'tr-d12-cairo-siwa-west-bus').arrive_date).toBe('2027-04-13')
  })

  it('vendors 沒有電話、WhatsApp、email', () => {
    for (const v of rows.vendors) {
      expect(v.phone ?? null).toBeNull()
      expect(v.whatsapp ?? null).toBeNull()
      expect(v.email ?? null).toBeNull()
    }
  })

  it('attractions、lodgings 的 sort_order 依 seed 順序遞增；itinerary_items 沿用 seed 的值', () => {
    expect(rows.attractions.map((r) => r.sort_order)).toEqual(
      tables.attractions.map((_, i) => i + 1),
    )
    expect(rows.lodgings.map((r) => r.sort_order)).toEqual(tables.lodgings.map((_, i) => i + 1))
    expect(rows.itinerary_items.map((r) => r.sort_order)).toEqual(
      tables.itinerary_items.map((r, i) => r.sort_order ?? i + 1),
    )
  })

  it('source_links.status 與被連結紀錄的 seed status 相同', () => {
    for (const link of rows.source_links) {
      const [table, code] = link.code.split(':')
      const rec = tables[table].find((r) => r.code === code)
      expect(link.status).toBe(rec.status ?? 'planned')
    }
  })

  it('trip 的 source 是 SRC-000，notes 註明年份暫定', () => {
    expect(tripSourceId).toBe(seedId('sources', 'SRC-000'))
    expect(rows.trips[0].notes).toContain('年份 2027 為暫定')
  })
})

describe('DB_COLUMNS 與 src/data/database.types.ts 一致', () => {
  const types = readFileSync(path.join(root, 'src', 'data', 'database.types.ts'), 'utf8')

  /** 取出 public.Tables.<table>.Insert 的欄位（Insert 不含 generated column） */
  function insertColumns(table) {
    const start = types.indexOf(`\n      ${table}: {\n        Row: {`)
    if (start < 0) return null
    const insert = types.indexOf('Insert: {', start)
    const end = types.indexOf('}', insert)
    return [...types.slice(insert, end).matchAll(/^\s+(\w+)\??: (.+)$/gm)]
      .filter((m) => !m[2].startsWith('never'))
      .map((m) => m[1])
  }

  for (const table of Object.keys(DB_COLUMNS)) {
    it(table, () => {
      const cols = insertColumns(table)
      expect(cols, `database.types.ts 找不到 ${table}`).not.toBeNull()
      expect([...DB_COLUMNS[table]].sort()).toEqual([...cols].sort())
    })
  }
})

describe('seed-env', () => {
  it('parseDotenv', () => {
    expect(parseDotenv('# c\nA=1\nB = "two"\nC=\'3\'\n')).toEqual({ A: '1', B: 'two', C: '3' })
  })

  it('assertPublicKey 只接受 publishable / anon key', () => {
    const jwt = (role) =>
      ['e30', Buffer.from(JSON.stringify({ role })).toString('base64url'), 'sig'].join('.')
    expect(() => assertPublicKey('sb_publishable_abc')).not.toThrow()
    expect(() => assertPublicKey(jwt('anon'))).not.toThrow()
    expect(() => assertPublicKey('sb_secret_abc')).toThrow()
    expect(() => assertPublicKey(jwt('service_role'))).toThrow()
    expect(() => assertPublicKey('random')).toThrow()
    expect(() => assertPublicKey('')).toThrow()
  })
})

describe('helpers', () => {
  it('chunk、unionColumns', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
    expect(unionColumns([{ a: 1 }, { b: 2, a: 3 }])).toEqual(['a', 'b'])
  })
})
