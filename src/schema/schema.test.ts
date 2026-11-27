import { describe, expect, expectTypeOf, it } from 'vitest'
import type { z } from 'zod'
import type { Tables, TablesInsert } from '@/data/database.types'
import types from '@/data/database.types.ts?raw'
import {
  AUDITED_TABLES,
  PATCH_EXCLUDED,
  SYSTEM_FIELDS,
  TABLE_NAMES,
  appSettings,
  revisions,
  schemas,
  type TableName,
} from './index'

// ---------------------------------------------------------------------------
// 型別層級：Zod 的輸出必須可以直接寫入／當作 DB 型別使用（tsc -b 會檢查）
// ---------------------------------------------------------------------------
type RowOf<T extends TableName> = z.output<(typeof schemas)[T]['Row']>
type InsertOf<T extends TableName> = z.output<(typeof schemas)[T]['Insert']>

describe('Zod 型別與 database.types.ts 相容（編譯期檢查）', () => {
  it('Row / Insert', () => {
    expectTypeOf<RowOf<'trips'>>().toExtend<Tables<'trips'>>()
    expectTypeOf<RowOf<'regions'>>().toExtend<Tables<'regions'>>()
    expectTypeOf<RowOf<'sources'>>().toExtend<Tables<'sources'>>()
    expectTypeOf<RowOf<'source_links'>>().toExtend<Tables<'source_links'>>()
    expectTypeOf<RowOf<'attachments'>>().toExtend<Tables<'attachments'>>()
    expectTypeOf<RowOf<'days'>>().toExtend<Tables<'days'>>()
    expectTypeOf<RowOf<'itinerary_items'>>().toExtend<Tables<'itinerary_items'>>()
    expectTypeOf<RowOf<'transports'>>().toExtend<Tables<'transports'>>()
    expectTypeOf<RowOf<'lodgings'>>().toExtend<Tables<'lodgings'>>()
    expectTypeOf<RowOf<'attractions'>>().toExtend<Tables<'attractions'>>()
    expectTypeOf<RowOf<'activities'>>().toExtend<Tables<'activities'>>()
    expectTypeOf<RowOf<'restaurants'>>().toExtend<Tables<'restaurants'>>()
    expectTypeOf<RowOf<'vendors'>>().toExtend<Tables<'vendors'>>()
    expectTypeOf<RowOf<'prices'>>().toExtend<Tables<'prices'>>()
    expectTypeOf<RowOf<'essentials'>>().toExtend<Tables<'essentials'>>()
    expectTypeOf<RowOf<'products'>>().toExtend<Tables<'products'>>()
    expectTypeOf<RowOf<'links'>>().toExtend<Tables<'links'>>()
    expectTypeOf<RowOf<'exchange_rates'>>().toExtend<Tables<'exchange_rates'>>()
    expectTypeOf<RowOf<'checklist_items'>>().toExtend<Tables<'checklist_items'>>()
    expectTypeOf<z.output<typeof appSettings.Row>>().toExtend<Tables<'app_settings'>>()
    expectTypeOf<z.output<typeof revisions.Row>>().toExtend<Tables<'revisions'>>()

    expectTypeOf<InsertOf<'trips'>>().toExtend<TablesInsert<'trips'>>()
    expectTypeOf<InsertOf<'regions'>>().toExtend<TablesInsert<'regions'>>()
    expectTypeOf<InsertOf<'sources'>>().toExtend<TablesInsert<'sources'>>()
    expectTypeOf<InsertOf<'source_links'>>().toExtend<TablesInsert<'source_links'>>()
    expectTypeOf<InsertOf<'attachments'>>().toExtend<TablesInsert<'attachments'>>()
    expectTypeOf<InsertOf<'days'>>().toExtend<TablesInsert<'days'>>()
    expectTypeOf<InsertOf<'itinerary_items'>>().toExtend<TablesInsert<'itinerary_items'>>()
    expectTypeOf<InsertOf<'transports'>>().toExtend<TablesInsert<'transports'>>()
    expectTypeOf<InsertOf<'lodgings'>>().toExtend<TablesInsert<'lodgings'>>()
    expectTypeOf<InsertOf<'attractions'>>().toExtend<TablesInsert<'attractions'>>()
    expectTypeOf<InsertOf<'activities'>>().toExtend<TablesInsert<'activities'>>()
    expectTypeOf<InsertOf<'restaurants'>>().toExtend<TablesInsert<'restaurants'>>()
    expectTypeOf<InsertOf<'vendors'>>().toExtend<TablesInsert<'vendors'>>()
    expectTypeOf<InsertOf<'prices'>>().toExtend<TablesInsert<'prices'>>()
    expectTypeOf<InsertOf<'essentials'>>().toExtend<TablesInsert<'essentials'>>()
    expectTypeOf<InsertOf<'products'>>().toExtend<TablesInsert<'products'>>()
    expectTypeOf<InsertOf<'links'>>().toExtend<TablesInsert<'links'>>()
    expectTypeOf<InsertOf<'exchange_rates'>>().toExtend<TablesInsert<'exchange_rates'>>()
    expectTypeOf<InsertOf<'checklist_items'>>().toExtend<TablesInsert<'checklist_items'>>()
  })
})

// ---------------------------------------------------------------------------
// 執行期：欄位名稱、nullable、必填與 database.types.ts 一致
// ---------------------------------------------------------------------------
interface Column {
  name: string
  optional: boolean
  nullable: boolean
  never: boolean
}

/** 取出 public.Tables.<table>.<Row|Insert> 的欄位 */
function columns(table: string, part: 'Row' | 'Insert'): Column[] {
  const start = types.indexOf(`\n      ${table}: {\n        Row: {`)
  if (start < 0) throw new Error(`database.types.ts 找不到 ${table}`)
  const from = types.indexOf(`${part}: {`, start)
  // 欄位型別可能跨多行（例如 enum union），取到該區塊的結尾（8 個空白 + }）
  const end = types.indexOf('\n        }', from)
  const body = types.slice(from, end)
  const out: Column[] = []
  const re = /^ {10}(\w+)(\??): ([\s\S]*?)(?=\n {10}\w+\??: |$)/gm
  for (const m of body.matchAll(re)) {
    const type = m[3] ?? ''
    out.push({
      name: m[1] ?? '',
      optional: m[2] === '?',
      nullable: /\|\s*null\b/.test(type),
      never: type.trim().startsWith('never'),
    })
  }
  return out
}

const keysOf = (schema: z.ZodObject) => Object.keys(schema.shape).sort()

describe('Zod 欄位與 database.types.ts 一致', () => {
  it('schemas 涵蓋 app.audited_tables() 的所有表', () => {
    expect([...TABLE_NAMES].sort()).toEqual([...AUDITED_TABLES].sort())
  })

  for (const table of TABLE_NAMES) {
    describe(table, () => {
      const s = schemas[table]
      const row = columns(table, 'Row')
      const insert = columns(table, 'Insert').filter((c) => !c.never)

      it('Row：欄位名稱相同、nullable 相同', () => {
        expect(keysOf(s.Row)).toEqual(row.map((c) => c.name).sort())
        for (const c of row) {
          const field = (s.Row.shape as Record<string, z.ZodType>)[c.name]
          expect(field?.safeParse(null).success, `${c.name} nullable`).toBe(c.nullable)
        }
      })

      it('Insert：DB Insert 欄位扣掉 version / created_at / updated_at；必填相同', () => {
        const expected = insert
          .filter((c) => !(SYSTEM_FIELDS as readonly string[]).includes(c.name))
          .map((c) => c.name)
          .sort()
        expect(keysOf(s.Insert)).toEqual(expected)
        for (const c of insert) {
          const field = (s.Insert.shape as Record<string, z.ZodType>)[c.name]
          if (!field) continue
          expect(field.safeParse(undefined).success, `${c.name} optional`).toBe(c.optional)
          expect(field.safeParse(null).success, `${c.name} nullable`).toBe(c.nullable)
        }
      })

      it('Patch：Insert 扣掉 id / trip_id / code / deleted_at，全部可省略', () => {
        const expected = keysOf(s.Insert).filter(
          (k) => !(PATCH_EXCLUDED as readonly string[]).includes(k),
        )
        expect(keysOf(s.Patch)).toEqual(expected)
        expect(s.Patch.safeParse({}).success).toBe(true)
      })
    })
  }

  it('app_settings、revisions 的 Row', () => {
    expect(keysOf(appSettings.Row)).toEqual(
      columns('app_settings', 'Row')
        .map((c) => c.name)
        .sort(),
    )
    expect(keysOf(revisions.Row)).toEqual(
      columns('revisions', 'Row')
        .map((c) => c.name)
        .sort(),
    )
  })
})

// ---------------------------------------------------------------------------
// 與 DB CHECK constraint 一致的規則（對照 supabase/tests/05_constraints_test.sql）
// ---------------------------------------------------------------------------
const TRIP = 'e921dab6-1b59-5539-ad0d-d4f36c3404aa'
const OTHER = '061399f1-fd70-5182-aeac-74016ff01d18'
const ok = (schema: z.ZodType, v: unknown) => expect(schema.safeParse(v).success).toBe(true)
const bad = (schema: z.ZodType, v: unknown) => expect(schema.safeParse(v).success).toBe(false)

describe('欄位規則', () => {
  const link = { trip_id: TRIP, title: '官網', url: 'https://example.com' }

  it('不允許空字串；長度以字元計算（emoji 算 1 個字）', () => {
    bad(schemas.links.Insert, { ...link, title: '' })
    bad(schemas.links.Insert, { ...link, notes: '' })
    ok(schemas.links.Insert, { ...link, title: '😀'.repeat(200) })
    bad(schemas.links.Insert, { ...link, title: '字'.repeat(201) })
    ok(schemas.links.Insert, { ...link, notes: 'x'.repeat(5000) })
    bad(schemas.links.Insert, { ...link, notes: 'x'.repeat(5001) })
  })

  it('URL 必須 http(s)、≤ 2000', () => {
    bad(schemas.links.Insert, { ...link, url: 'ftp://x' })
    bad(schemas.links.Insert, { ...link, url: `https://${'a'.repeat(1993)}` })
  })

  it('source_pages：正整數、最多 100 個', () => {
    ok(schemas.links.Insert, { ...link, source_pages: [1, 2] })
    bad(schemas.links.Insert, { ...link, source_pages: [0] })
    bad(schemas.links.Insert, { ...link, source_pages: [1.5] })
    bad(schemas.links.Insert, { ...link, source_pages: Array(101).fill(1) })
  })

  it('code 1–100；status 必須是 item_status', () => {
    bad(schemas.links.Insert, { ...link, code: 'x'.repeat(101) })
    bad(schemas.links.Insert, { ...link, status: 'unknown' })
  })

  it('trips：end_date >= start_date；主幣別在支援幣別中', () => {
    const trip = {
      title: '埃及',
      base_currency: 'TWD',
      supported_currencies: ['TWD', 'EGP'],
      start_date: '2027-04-01',
      end_date: '2027-04-18',
    }
    ok(schemas.trips.Insert, trip)
    bad(schemas.trips.Insert, { ...trip, end_date: '2027-03-31' })
    bad(schemas.trips.Insert, { ...trip, base_currency: 'USD' })
    bad(schemas.trips.Insert, { ...trip, supported_currencies: ['twd'] })
    bad(schemas.trips.Insert, { ...trip, start_date: '2027-02-30' })
  })

  it('lodgings：check_out > check_in', () => {
    const l = { trip_id: TRIP, name: '旅館', check_in: '2027-04-01' }
    ok(schemas.lodgings.Insert, { ...l, check_out: '2027-04-02' })
    bad(schemas.lodgings.Insert, { ...l, check_out: '2027-04-01' })
  })

  it('vendors：未確認可公開前不能填電話、WhatsApp、email', () => {
    const v = { trip_id: TRIP, name: '業者' }
    bad(schemas.vendors.Insert, { ...v, phone: '+20 100' })
    bad(schemas.vendors.Insert, { ...v, email: 'a@b' })
    ok(schemas.vendors.Insert, { ...v, phone: '+20 100', contact_publishable: true })
    ok(schemas.vendors.Insert, { ...v, website: 'https://x.y' })
  })

  it('attractions / restaurants：至少一個名稱', () => {
    bad(schemas.attractions.Insert, { trip_id: TRIP })
    ok(schemas.attractions.Insert, { trip_id: TRIP, name_en: 'Giza' })
    bad(schemas.restaurants.Insert, { trip_id: TRIP })
    ok(schemas.restaurants.Insert, { trip_id: TRIP, name_original: 'Koshary' })
  })

  it('attachments：ref_table 與 ref_id 同時有或同時沒有；大小 ≤ 20 MB', () => {
    const a = { trip_id: TRIP, storage_path: 'x/y.pdf' }
    ok(schemas.attachments.Insert, a)
    bad(schemas.attachments.Insert, { ...a, ref_table: 'days' })
    ok(schemas.attachments.Insert, { ...a, ref_table: 'days', ref_id: OTHER })
    bad(schemas.attachments.Insert, { ...a, ref_table: 'revisions', ref_id: OTHER })
    bad(schemas.attachments.Insert, { ...a, size_bytes: 20971521 })
  })

  it('itinerary_items：最多連結一個項目；替代方案必須指定 alternative_to_id', () => {
    const it0 = { trip_id: TRIP, kind: 'activity', title: '金字塔' }
    ok(schemas.itinerary_items.Insert, it0)
    bad(schemas.itinerary_items.Insert, { ...it0, transport_id: OTHER, lodging_id: OTHER })
    bad(schemas.itinerary_items.Insert, { ...it0, plan_role: 'alternative' })
    ok(schemas.itinerary_items.Insert, {
      ...it0,
      plan_role: 'alternative',
      alternative_to_id: OTHER,
    })
    bad(schemas.itinerary_items.Insert, { ...it0, id: OTHER, alternative_to_id: OTHER })
  })

  it('transports：arrive_date >= depart_date；plan_role 值域', () => {
    const t = { trip_id: TRIP, depart_date: '2027-04-05' }
    ok(schemas.transports.Insert, { ...t, arrive_date: '2027-04-06' })
    bad(schemas.transports.Insert, { ...t, arrive_date: '2027-04-04' })
    bad(schemas.transports.Insert, { ...t, plan_role: 'other' })
    ok(schemas.transports.Insert, { ...t, depart_time: '19:40', arrive_time: '06:00:00' })
    bad(schemas.transports.Insert, { ...t, depart_time: '25:00' })
  })

  describe('prices', () => {
    const p = {
      trip_id: TRIP,
      activity_id: OTHER,
      price_type: 'latest_quote',
      amount: 15,
      currency: 'USD',
      unit: 'per_person',
    }

    it('剛好連結一個項目', () => {
      ok(schemas.prices.Insert, p)
      bad(schemas.prices.Insert, { ...p, activity_id: null })
      bad(schemas.prices.Insert, { ...p, lodging_id: OTHER })
    })

    it('金額 >= 0、最多 2 位小數（numeric(12,2) 不可被四捨五入）', () => {
      ok(schemas.prices.Insert, { ...p, amount: 0 })
      ok(schemas.prices.Insert, { ...p, amount: 1234.56 })
      ok(schemas.prices.Insert, { ...p, amount: 0.1 + 0.2 })
      bad(schemas.prices.Insert, { ...p, amount: -1 })
      bad(schemas.prices.Insert, { ...p, amount: 1.234 })
      bad(schemas.prices.Insert, { ...p, amount: 1e10 })
      bad(schemas.prices.Insert, { ...p, quantity: 0 })
      bad(schemas.prices.Insert, { ...p, group_size: 0 })
    })

    it('historical_reference：必須有 quoted_at，且不可 verified', () => {
      const h = { ...p, price_type: 'historical_reference' }
      bad(schemas.prices.Insert, h)
      ok(schemas.prices.Insert, { ...h, quoted_at: '2025-08' })
      bad(schemas.prices.Insert, { ...h, quoted_at: '2025-08', verification_status: 'verified' })
      bad(schemas.prices.Insert, { ...h, quoted_at: '2025/08' })
    })

    it('valid_to >= valid_from；幣別格式；單位值域', () => {
      bad(schemas.prices.Insert, { ...p, valid_from: '2027-04-02', valid_to: '2027-04-01' })
      bad(schemas.prices.Insert, { ...p, currency: 'usd' })
      bad(schemas.prices.Insert, { ...p, unit: 'per_day' })
    })
  })

  it('exchange_rates：rate_to_base > 0、最多 8 位小數', () => {
    const r = { trip_id: TRIP, currency: 'EGP', rate_to_base: 0.65, as_of: '2026-11-28' }
    ok(schemas.exchange_rates.Insert, r)
    bad(schemas.exchange_rates.Insert, { ...r, rate_to_base: 0 })
    bad(schemas.exchange_rates.Insert, { ...r, rate_to_base: 0.123456789 })
  })

  it('checklist_items.related：[{ table, id }]', () => {
    const c = { trip_id: TRIP, title: '訂票' }
    ok(schemas.checklist_items.Insert, { ...c, related: [{ table: 'transports', id: OTHER }] })
    bad(schemas.checklist_items.Insert, { ...c, related: [{ table: 'users', id: OTHER }] })
  })
})
