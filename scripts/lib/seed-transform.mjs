// data/seeds/*.json → 資料庫列（純函式，不做 I/O）。
// 規格：docs/DATA_SCHEMA.md §1（UUIDv5）、§10（Seed 欄位對應）、§11（Seed 寫入注意事項）。
//
// 主要輸出：transformSeeds(tables) → { rows: { <table>: [row, …] }, tripId, tripSourceId, errors }
//   * rows 的 key 依寫入順序（FK 相依順序）排列。
//   * trips 列不含 source_id（trips ↔ sources 互相參照）；由呼叫端在 sources 寫入後再更新。

import { createHash } from 'node:crypto'

// ---------------------------------------------------------------------------
// UUIDv5（RFC 9562 / RFC 4122 §4.3）
// ---------------------------------------------------------------------------
export const SEED_NAMESPACE = '35a25370-231c-42f6-93d5-400392e305c1'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function uuidv5(name, namespace = SEED_NAMESPACE) {
  if (!UUID_RE.test(namespace)) throw new Error(`namespace 不是 UUID：${namespace}`)
  const ns = Buffer.from(namespace.replace(/-/g, ''), 'hex')
  const hash = createHash('sha1')
    .update(ns)
    .update(Buffer.from(String(name), 'utf8'))
    .digest()
  const bytes = hash.subarray(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x50 // version 5
  bytes[8] = (bytes[8] & 0x3f) | 0x80 // variant RFC 4122
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/** seed 紀錄的主鍵：uuidv5('<table>:<code>') */
export const seedId = (table, code) => uuidv5(`${table}:${code}`)

// ---------------------------------------------------------------------------
// 資料庫欄位（可寫入、非 generated）。scripts/lib/seed-transform.test.mjs 會與
// src/data/database.types.ts 比對，schema 變更後若沒有同步更新，測試會失敗。
// ---------------------------------------------------------------------------
const COMMON = [
  'id',
  'trip_id',
  'code',
  'sort_order',
  'status',
  'notes',
  'source_id',
  'source_pages',
  'version',
  'created_at',
  'updated_at',
  'deleted_at',
]
const without = (cols, ...drop) => cols.filter((c) => !drop.includes(c))

export const DB_COLUMNS = {
  trips: [
    ...without(COMMON, 'trip_id'),
    'title',
    'destination',
    'start_date',
    'end_date',
    'departure_place',
    'departure_local_time',
    'departure_tz',
    'timezone',
    'base_currency',
    'supported_currencies',
    'travelers_count',
  ],
  sources: [
    ...COMMON,
    'kind',
    'title',
    'author',
    'original_filename',
    'sha256',
    'published_at',
    'imported_on',
    'url',
    'page_count',
    'description',
    'verification_status',
    'redistribution',
    'attachment_id',
    'region_ids',
  ],
  regions: [...without(COMMON, 'status'), 'name_zh', 'name_en', 'visit_status'],
  attachments: [
    ...COMMON,
    'storage_path',
    'original_filename',
    'mime_type',
    'size_bytes',
    'page_count',
    'title',
    'ref_table',
    'ref_id',
  ],
  source_links: [...COMMON, 'ref_table', 'ref_id', 'pages', 'note'],
  days: [...COMMON, 'day_number', 'date', 'location_label', 'plan_text', 'title', 'night_plan'],
  vendors: [
    ...COMMON,
    'name',
    'contact_person',
    'phone',
    'whatsapp',
    'email',
    'website',
    'contact_publishable',
    'contact_verification',
    'service_region_ids',
    'services',
    'negotiation_notes',
    'last_contacted_on',
    'last_verified_on',
  ],
  transports: [
    ...COMMON,
    'mode',
    'operator',
    'service_number',
    'from_place',
    'to_place',
    'from_station',
    'to_station',
    'from_region_id',
    'to_region_id',
    'depart_date',
    'depart_time',
    'depart_tz',
    'arrive_date',
    'arrive_time',
    'arrive_tz',
    'duration_minutes',
    'duration_text',
    'is_round_trip',
    'is_overnight',
    'ticket_class',
    'luggage_allowance',
    'intermediate_stops',
    'booking_url',
    'vendor_id',
    'plan_role',
    'alternative_to_id',
  ],
  lodgings: [
    ...COMMON,
    'name',
    'name_original',
    'name_canonical',
    'region_id',
    'platform',
    'booking_url',
    'address',
    'map_url',
    'phone',
    'check_in',
    'check_out',
    'check_in_time',
    'check_out_time',
    'rooms',
    'guests',
    'room_type',
    'breakfast_included',
    'cancellation_policy',
  ],
  attractions: [
    ...COMMON,
    'name_zh',
    'name_en',
    'region_id',
    'map_url',
    'url',
    'opening_hours',
    'duration_minutes',
    'booking_url',
  ],
  activities: [
    ...COMMON,
    'title',
    'kind',
    'region_id',
    'vendor_id',
    'duration_minutes',
    'duration_text',
    'candidate_dates',
    'included_attraction_ids',
    'includes',
    'excludes',
    'conditions',
  ],
  restaurants: [
    ...COMMON,
    'name_zh',
    'name_en',
    'name_original',
    'region_id',
    'cuisine',
    'recommended_dishes',
    'address',
    'map_url',
    'opening_hours',
    'menu_attachment_ids',
    'verification_status',
  ],
  essentials: [...COMMON, 'topic', 'title', 'content', 'verification_status'],
  products: [...COMMON, 'name', 'category', 'store', 'region_id', 'url'],
  links: [...COMMON, 'title', 'url', 'category', 'region_id'],
  exchange_rates: [...COMMON, 'currency', 'rate_to_base', 'as_of'],
  checklist_items: [
    ...COMMON,
    'title',
    'category',
    'kind',
    'related',
    'dates',
    'owner_name',
    'due_date',
  ],
  prices: [
    ...without(COMMON, 'status', 'sort_order'),
    'transport_id',
    'lodging_id',
    'activity_id',
    'attraction_id',
    'restaurant_id',
    'essential_id',
    'product_id',
    'vendor_id',
    'price_type',
    'option_label',
    'amount',
    'currency',
    'unit',
    'group_size',
    'quantity',
    'conditions',
    'includes',
    'excludes',
    'original_text',
    'quoted_at',
    'last_verified_on',
    'valid_from',
    'valid_to',
    'verification_status',
    'equivalent_of_id',
  ],
  itinerary_items: [
    ...COMMON,
    'day_id',
    'kind',
    'title',
    'start_time',
    'end_time',
    'region_id',
    'place_name',
    'map_url',
    'transport_id',
    'lodging_id',
    'attraction_id',
    'activity_id',
    'restaurant_id',
    'plan_role',
    'alternative_to_id',
    'covered_by_item_id',
    'selected_price_id',
  ],
}

/** FK 相依順序（被參照的表在前）。source_links 最後（ref_id 不是 FK，但 source_id 是）。 */
export const WRITE_ORDER = [
  'trips',
  'sources',
  'regions',
  'vendors',
  'days',
  'attractions',
  'transports',
  'lodgings',
  'activities',
  'restaurants',
  'essentials',
  'products',
  'links',
  'exchange_rates',
  'prices',
  'itinerary_items',
  'checklist_items',
  'attachments',
  'source_links',
]

/** 由 trigger 維護或由本程式推導的欄位：seed 不可自行指定 */
const RESERVED = [
  'id',
  'trip_id',
  'version',
  'created_at',
  'updated_at',
  'source_id',
  'source_pages',
]

/** 單一 `*_code` → `*_id`（被參照的表） */
const CODE_REFS = {
  region_code: ['region_id', 'regions'],
  from_region_code: ['from_region_id', 'regions'],
  to_region_code: ['to_region_id', 'regions'],
  vendor_code: ['vendor_id', 'vendors'],
  transport_code: ['transport_id', 'transports'],
  lodging_code: ['lodging_id', 'lodgings'],
  activity_code: ['activity_id', 'activities'],
  attraction_code: ['attraction_id', 'attractions'],
  restaurant_code: ['restaurant_id', 'restaurants'],
  essential_code: ['essential_id', 'essentials'],
  product_code: ['product_id', 'products'],
  day_code: ['day_id', 'days'],
  covered_by_item_code: ['covered_by_item_id', 'itinerary_items'],
  selected_price_code: ['selected_price_id', 'prices'],
}
/** 自我參照（同一張表） */
const SELF_REFS = {
  alternative_to_code: 'alternative_to_id',
  equivalent_of_code: 'equivalent_of_id',
}
/** `*_codes` → uuid 陣列 */
const CODE_ARRAY_REFS = {
  region_codes: ['region_ids', 'regions'],
  service_region_codes: ['service_region_ids', 'regions'],
  included_attraction_codes: ['included_attraction_ids', 'attractions'],
  menu_attachment_codes: ['menu_attachment_ids', 'attachments'],
}
/** 第 N 天 → 日期 */
const DAY_FIELDS = {
  depart_day: 'depart_date',
  arrive_day: 'arrive_date',
  check_in_day: 'check_in',
  check_out_day: 'check_out',
}
const DAY_ARRAY_FIELDS = {
  candidate_days: 'candidate_dates',
  day_numbers: 'dates',
}
/** 只有 trip.json 有、資料庫沒有欄位的值：寫入 notes */
const TRIP_NOTE_FIELDS = ['year_is_assumed', 'locale']

export const REVIEW_PREFIX = '待確認：'

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

/** 把 seed 檔內容整理成 { table: records[] }（支援單表與多表格式） */
export function collectTables(docs) {
  const tables = {}
  const errors = []
  for (const { file, doc } of docs) {
    const groups = doc?.tables ?? (doc?.table ? { [doc.table]: doc.records } : null)
    if (!groups) {
      errors.push(`${file}: 不是 {table, records} 或 {tables} 格式`)
      continue
    }
    for (const [table, records] of Object.entries(groups)) {
      if (!Array.isArray(records)) errors.push(`${file}: ${table} 不是陣列`)
      else if (tables[table]) errors.push(`${file}: 資料表 ${table} 在多個檔案中出現`)
      else tables[table] = records
    }
  }
  return { tables, errors }
}

/** start_date（YYYY-MM-DD）+ day_number − 1 → YYYY-MM-DD（UTC 計算，不受時區影響） */
export function dayToDate(startDate, dayNumber) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate ?? ''))
    throw new Error(`start_date 格式錯誤：${startDate}`)
  if (!Number.isInteger(dayNumber) || dayNumber < 1)
    throw new Error(`day_number 不正確：${dayNumber}`)
  const d = new Date(`${startDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dayNumber - 1)
  return d.toISOString().slice(0, 10)
}

function buildNotes(notes, extra, review) {
  const lines = []
  if (notes != null && notes !== '') lines.push(notes)
  lines.push(...extra)
  for (const r of review ?? []) lines.push(`${REVIEW_PREFIX}${r}`)
  return lines.length ? lines.join('\n') : null
}

/** 同一張表內的自我參照：被參照的列排在前面（穩定排序） */
function orderSelfRefs(rows, refCols) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const done = new Set()
  const out = []
  const visit = (row, stack) => {
    if (done.has(row.id)) return
    if (stack.has(row.id)) return // 循環：交給 DB 回報
    stack.add(row.id)
    for (const c of refCols) {
      const target = row[c] && byId.get(row[c])
      if (target) visit(target, stack)
    }
    done.add(row.id)
    out.push(row)
  }
  for (const r of rows) visit(r, new Set())
  return out
}

// ---------------------------------------------------------------------------
// 主轉換
// ---------------------------------------------------------------------------
export function transformSeeds(tables) {
  const errors = []
  const err = (where, msg) => errors.push(`${where}: ${msg}`)

  const trips = tables.trips ?? []
  if (trips.length !== 1) {
    return { rows: {}, tripId: null, tripSourceId: null, errors: ['trips: 必須剛好有一筆'] }
  }
  const trip = trips[0]
  const tripId = seedId('trips', trip.code)

  const codes = {}
  for (const [table, records] of Object.entries(tables)) {
    codes[table] = new Set(records.map((r) => r.code))
  }
  const refId = (where, table, code) => {
    if (code == null) return null
    if (!codes[table]?.has(code)) err(where, `找不到 ${table}.${code}`)
    return seedId(table, code)
  }
  const toDate = (where, field, n) => {
    if (n == null) return null
    try {
      return dayToDate(trip.start_date, n)
    } catch (e) {
      err(where, `${field}：${e.message}`)
      return null
    }
  }

  const out = {}
  const sourceLinks = []
  let tripSourceId = null

  for (const [table, records] of Object.entries(tables)) {
    const columns = DB_COLUMNS[table]
    if (!columns) {
      err(table, '資料庫沒有這張表')
      continue
    }
    if (table === 'source_links') {
      err(table, 'source_links 由 sources[] 自動產生，seed 不可直接提供')
      continue
    }
    const rows = []
    for (const [index, rec] of records.entries()) {
      const where = `${table}.${rec.code}`
      if (!rec.code) {
        err(table, '缺少 code')
        continue
      }
      const row = { id: seedId(table, rec.code) }
      if (table !== 'trips') row.trip_id = tripId
      const extraNotes = []

      for (const [key, value] of Object.entries(rec)) {
        if (key === 'notes' || key === '_review' || key === 'sources') continue
        if (RESERVED.includes(key)) {
          err(where, `seed 不可指定 ${key}（由程式或 trigger 產生）`)
        } else if (CODE_REFS[key]) {
          const [col, target] = CODE_REFS[key]
          row[col] = refId(where, target, value)
        } else if (SELF_REFS[key]) {
          row[SELF_REFS[key]] = refId(where, table, value)
        } else if (CODE_ARRAY_REFS[key]) {
          const [col, target] = CODE_ARRAY_REFS[key]
          row[col] = value == null ? null : value.map((c) => refId(where, target, c))
        } else if (DAY_FIELDS[key]) {
          row[DAY_FIELDS[key]] = toDate(where, key, value)
        } else if (DAY_ARRAY_FIELDS[key]) {
          row[DAY_ARRAY_FIELDS[key]] =
            value == null ? null : value.map((n) => toDate(where, key, n))
        } else if (key === 'related') {
          row.related =
            value == null
              ? null
              : value.map((s) => {
                  const i = String(s).indexOf(':')
                  const t = String(s).slice(0, i)
                  const c = String(s).slice(i + 1)
                  if (i < 1 || !DB_COLUMNS[t]) err(where, `related 格式錯誤：${s}`)
                  return { table: t, id: refId(where, t, c) }
                })
        } else if (table === 'trips' && TRIP_NOTE_FIELDS.includes(key)) {
          if (key === 'year_is_assumed' && value === true) {
            extraNotes.push(`年份 ${String(trip.start_date).slice(0, 4)} 為暫定`)
          } else if (key === 'locale' && value != null) {
            extraNotes.push(`語系：${value}`)
          }
        } else if (columns.includes(key)) {
          row[key] = value
        } else {
          err(where, `欄位 ${key} 在資料庫中沒有對應欄位`)
        }
      }

      if (table === 'days') {
        if ('date' in rec) err(where, 'days.date 由 day_number 推算，seed 不可指定')
        row.date = toDate(where, 'day_number', rec.day_number)
      }

      // sort_order 未提供時，用在 seed 陣列中的位置（1 起算），讓網站顯示順序與 seed 檔一致
      if (columns.includes('sort_order') && row.sort_order == null) row.sort_order = index + 1

      row.notes = buildNotes(rec.notes, extraNotes, rec._review)
      if (row.notes == null) delete row.notes

      // sources[]：第一筆 → source_id / source_pages；其餘 → source_links
      if (rec.sources != null) {
        if (table === 'sources') err(where, 'sources 表的紀錄不可再有 sources[]')
        else if (!Array.isArray(rec.sources)) err(where, 'sources 必須是陣列')
        else {
          const seen = new Set()
          rec.sources.forEach((s, i) => {
            const sourceId = refId(where, 'sources', s?.source)
            const pages = Array.isArray(s?.pages) && s.pages.length ? s.pages : null
            if (seen.has(s?.source)) err(where, `sources 重複：${s?.source}`)
            seen.add(s?.source)
            if (i === 0) {
              if (table === 'trips') tripSourceId = sourceId
              else row.source_id = sourceId
              row.source_pages = pages
            } else {
              const code = `${table}:${rec.code}:${s.source}`
              sourceLinks.push({
                id: seedId('source_links', code),
                trip_id: tripId,
                code,
                source_id: sourceId,
                ref_table: table,
                ref_id: row.id,
                pages,
                // 與被連結的紀錄相同；沒有 status 的表（regions、prices）或未指定時用 planned
                status: (columns.includes('status') && rec.status) || 'planned',
              })
            }
          })
        }
      }

      for (const col of Object.keys(row)) {
        if (!columns.includes(col)) err(where, `轉換後的欄位 ${col} 不在資料庫中`)
      }
      rows.push(row)
    }
    const selfCols = Object.values(SELF_REFS).filter((c) => columns.includes(c))
    out[table] = selfCols.length ? orderSelfRefs(rows, selfCols) : rows
  }
  if (sourceLinks.length) out.source_links = sourceLinks

  const unknownOrder = Object.keys(out).filter((t) => !WRITE_ORDER.includes(t))
  for (const t of unknownOrder) err(t, '不在 WRITE_ORDER 中')
  const ordered = {}
  for (const t of WRITE_ORDER) if (out[t]) ordered[t] = out[t]

  return { rows: ordered, tripId, tripSourceId, errors }
}

/** 一張表的列可能有不同的欄位組合：回傳聯集（給 PostgREST 的 columns 參數） */
export function unionColumns(rows) {
  const set = new Set()
  for (const r of rows) for (const k of Object.keys(r)) set.add(k)
  return [...set]
}

export function chunk(items, size) {
  const out = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
