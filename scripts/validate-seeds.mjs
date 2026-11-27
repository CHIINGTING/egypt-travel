#!/usr/bin/env node
// 驗證 data/seeds/*.json：代碼唯一、關聯存在、幣別、日期、計價單位、來源頁碼、隱私規則。
// 不需要任何套件或憑證。用法：node scripts/validate-seeds.mjs [--json]
// 欄位層級（長度、範圍、必填、值域、價格規則）另外以 src/schema 的 Zod schema 驗證 seed 轉換後的列
// （scripts/lib/seed-zod.mjs）；本腳本其餘部分負責跨檔關聯、主行程優先、隱私等檢查。

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { transformSeeds } from './lib/seed-transform.mjs'
import { loadSchemas, validateRowsWithZod } from './lib/seed-zod.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const seedDir = join(root, 'data', 'seeds')
const asJson = process.argv.includes('--json')

const ENUMS = {
  status: ['candidate', 'tentative', 'planned', 'booked', 'done', 'cancelled'],
  plan_role: ['primary', 'alternative', 'reference'],
  region_status: ['planned', 'optional', 'reference_only'],
  night_plan: ['lodging', 'overnight_transport', 'in_flight', 'tour_included', 'none'],
  mode: ['flight', 'train', 'bus', 'private_car', 'taxi', 'cruise', 'ferry', 'tour_vehicle', 'walk', 'other'],
  price_type: ['historical_reference', 'estimate', 'latest_quote', 'negotiated', 'official', 'actual_paid'],
  unit: [
    'per_person', 'per_person_night', 'per_room_night', 'per_room_stay', 'per_vehicle',
    'per_boat', 'per_ride', 'per_group', 'per_item', 'per_hour', 'total', 'unknown',
  ],
  verification_status: ['unverified', 'verified', 'outdated', 'disputed'],
  source_kind: [
    'organizer_itinerary', 'pdf', 'web', 'screenshot', 'flight_confirmation', 'hotel_quote',
    'timetable', 'whatsapp_quote', 'official_site', 'email', 'manual', 'other',
  ],
  redistribution: ['permitted', 'not_permitted', 'unknown'],
}
const CODE_RE = /^(SRC-\d{3}|D\d{2}|[a-z0-9]+(-[a-z0-9]+)*)$/
const PARTIAL_DATE_RE = /^\d{4}(-\d{2}(-\d{2})?)?$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/
// 國際格式（+20 …）、本地格式（0 開頭、10–11 碼，可含空格或連字號）、連續 10 碼以上的數字
const PHONE_RES = [/\+\s?\d[\d\s-]{7,}\d/, /(?<![\w.-])0\d{2,3}[\s-]?\d{3,4}[\s-]?\d{4}(?![\w-])/, /(?<![\w.-])\d{10,13}(?![\w-])/]
const looksLikePhone = (text) => PHONE_RES.some((re) => re.test(text))
const PRICE_SUBJECTS = [
  'transport_code', 'lodging_code', 'activity_code', 'attraction_code',
  'restaurant_code', 'essential_code', 'product_code',
]
const SUBJECT_TABLE = {
  transport_code: 'transports', lodging_code: 'lodgings', activity_code: 'activities',
  attraction_code: 'attractions', restaurant_code: 'restaurants', essential_code: 'essentials',
  product_code: 'products',
}

const errors = []
const warnings = []
const err = (where, msg) => errors.push(`${where}: ${msg}`)
const warn = (where, msg) => warnings.push(`${where}: ${msg}`)

// ---- 載入 -----------------------------------------------------------------
const tables = {}
const files = readdirSync(seedDir).filter((f) => f.endsWith('.json')).sort()
for (const file of files) {
  const raw = readFileSync(join(seedDir, file), 'utf8')
  let doc
  try {
    doc = JSON.parse(raw)
  } catch (e) {
    err(file, `JSON 解析失敗：${e.message}`)
    continue
  }
  const groups = doc.tables ?? { [doc.table]: doc.records }
  for (const [table, records] of Object.entries(groups)) {
    if (!Array.isArray(records)) {
      err(file, `${table} 不是陣列`)
      continue
    }
    if (tables[table]) err(file, `資料表 ${table} 在多個檔案中出現`)
    tables[table] = records.map((r) => ({ ...r, _file: file }))
  }
}

const index = {}
for (const [table, records] of Object.entries(tables)) {
  index[table] = new Map()
  for (const r of records) {
    const where = `${r._file} ${table}`
    if (!r.code) err(where, '缺少 code')
    else if (!CODE_RE.test(r.code)) err(where, `code 格式不正確：${r.code}`)
    else if (index[table].has(r.code)) err(where, `code 重複：${r.code}`)
    else index[table].set(r.code, r)
  }
}

const need = (table) => tables[table] ?? []
const has = (table, code) => index[table]?.has(code)
const ref = (where, table, code) => {
  if (code == null) return
  if (!has(table, code)) err(where, `找不到 ${table}.${code}`)
}
const inEnum = (where, field, value, allowNull = false) => {
  if (value == null) {
    if (!allowNull) err(where, `${field} 不可為 null`)
    return
  }
  const values = ENUMS[field]
  if (!values.includes(value)) err(where, `${field} 不合法：${value}`)
}

// ---- trip -----------------------------------------------------------------
const trip = need('trips')[0]
if (!trip || need('trips').length !== 1) err('trip.json', '必須剛好有一筆 trip')
const start = trip ? new Date(`${trip.start_date}T00:00:00Z`) : null
const end = trip ? new Date(`${trip.end_date}T00:00:00Z`) : null
const totalDays = trip ? Math.round((end - start) / 86400000) + 1 : 0
const currencies = new Set(trip?.supported_currencies ?? [])
if (trip && !currencies.has(trip.base_currency)) err('trip', 'base_currency 不在 supported_currencies 中')
const dayDate = (n) => {
  const d = new Date(start.getTime() + (n - 1) * 86400000)
  return d.toISOString().slice(0, 10)
}
const checkDay = (where, field, n) => {
  if (n == null) return
  if (!Number.isInteger(n) || n < 1 || n > totalDays) err(where, `${field} 超出 1..${totalDays}：${n}`)
}

// ---- sources --------------------------------------------------------------
for (const s of need('sources')) {
  const where = `sources.${s.code}`
  inEnum(where, 'source_kind', s.kind)
  inEnum(where, 'verification_status', s.verification_status)
  inEnum(where, 'redistribution', s.redistribution)
  if (s.published_at && !PARTIAL_DATE_RE.test(s.published_at)) err(where, 'published_at 格式錯誤')
  for (const rc of s.region_codes ?? []) ref(where, 'regions', rc)
}

// 每筆資料都要有來源，頁碼需在 page_count 範圍內
const regionStatus = (code) => index.regions?.get(code)?.visit_status
for (const [table, records] of Object.entries(tables)) {
  if (table === 'sources') continue
  for (const r of records) {
    const where = `${table}.${r.code}`
    if (!Array.isArray(r.sources) || r.sources.length === 0) {
      err(where, '缺少 sources')
      continue
    }
    for (const s of r.sources) {
      const src = index.sources?.get(s.source)
      if (!src) {
        err(where, `找不到來源 ${s.source}`)
        continue
      }
      for (const p of s.pages ?? []) {
        if (src.page_count == null) err(where, `${s.source} 沒有頁數，不可指定頁碼`)
        else if (!Number.isInteger(p) || p < 1 || p > src.page_count) err(where, `${s.source} 頁碼超出範圍：${p}`)
      }
      if (src.kind === 'pdf' && !(s.pages?.length > 0)) err(where, `${s.source} 是 PDF，必須標示頁碼`)
    }
    if (r.status !== undefined) inEnum(where, 'status', r.status)
    if (r.status === 'booked' || r.status === 'done') err(where, '初始資料不得標示為已預訂或已完成')
    if (r.region_code !== undefined) ref(where, 'regions', r.region_code)
    const refOnly = r.region_code && regionStatus(r.region_code) === 'reference_only'
    const touchesRefOnly = [r.region_code, r.from_region_code, r.to_region_code].some(
      (c) => c && regionStatus(c) === 'reference_only',
    )
    if ((refOnly || touchesRefOnly) && r.status !== 'candidate') err(where, 'reference_only 區域的資料必須是 candidate')
    // 主行程優先：沒有 SRC-000 的紀錄只能是候選，不可指定日期
    const fromOrganizer = r.sources.some((s) => s.source === 'SRC-000')
    if (!fromOrganizer && !['regions', 'prices'].includes(table)) {
      if (r.status !== undefined && r.status !== 'candidate') err(where, '只來自參考資料的紀錄必須是 candidate')
      for (const f of ['candidate_days', 'day_numbers', 'depart_day', 'arrive_day', 'check_in_day', 'check_out_day'])
        if (r[f] != null) err(where, `只來自參考資料的紀錄不可指定日期（${f}）`)
      if (r.plan_role === 'primary') err(where, '只來自參考資料的紀錄不可是主行程')
    }
  }
}

// ---- regions --------------------------------------------------------------
for (const r of need('regions')) inEnum(`regions.${r.code}`, 'region_status', r.visit_status)

// ---- days / itinerary -----------------------------------------------------
const dayNumbers = new Set()
for (const d of need('days')) {
  const where = `days.${d.code}`
  checkDay(where, 'day_number', d.day_number)
  if (d.code !== `D${String(d.day_number).padStart(2, '0')}`) err(where, 'code 與 day_number 不一致')
  if (dayNumbers.has(d.day_number)) err(where, 'day_number 重複')
  dayNumbers.add(d.day_number)
  inEnum(where, 'night_plan', d.night_plan, true)
  if (!d.location_label || !d.plan_text) err(where, '必須保留原文 location_label 與 plan_text')
}
for (let n = 1; n <= totalDays; n++) if (!dayNumbers.has(n)) err('days', `缺少第 ${n} 天`)

const LINKS = { transport_code: 'transports', attraction_code: 'attractions', activity_code: 'activities', lodging_code: 'lodgings' }
for (const it of need('itinerary_items')) {
  const where = `itinerary_items.${it.code}`
  ref(where, 'days', it.day_code)
  inEnum(where, 'plan_role', it.plan_role)
  const links = Object.keys(LINKS).filter((k) => it[k] != null)
  if (links.length > 1) err(where, `最多只能連結一個項目：${links.join(', ')}`)
  for (const k of links) {
    ref(where, LINKS[k], it[k])
    const linked = index[LINKS[k]]?.get(it[k])
    if (linked && !linked.sources?.some((s) => s.source === 'SRC-000'))
      err(where, `行程項目不可連結只來自參考資料的紀錄：${it[k]}`)
  }
  if (it.plan_role === 'alternative') {
    if (!it.alternative_to_code) err(where, 'alternative 必須指定 alternative_to_code')
    ref(where, 'itinerary_items', it.alternative_to_code)
    const target = index.itinerary_items?.get(it.alternative_to_code)
    if (target && target.plan_role !== 'primary') err(where, 'alternative_to_code 必須指向主方案項目')
  }
  if (it.start_time && !TIME_RE.test(it.start_time)) err(where, 'start_time 格式錯誤')
}

// ---- transports -----------------------------------------------------------
for (const t of need('transports')) {
  const where = `transports.${t.code}`
  inEnum(where, 'mode', t.mode, true)
  inEnum(where, 'plan_role', t.plan_role)
  ref(where, 'regions', t.from_region_code)
  ref(where, 'regions', t.to_region_code)
  ref(where, 'vendors', t.vendor_code)
  checkDay(where, 'depart_day', t.depart_day)
  checkDay(where, 'arrive_day', t.arrive_day)
  if (t.depart_day != null && t.arrive_day != null && t.arrive_day < t.depart_day) err(where, '抵達日早於出發日')
  if (t.depart_day != null && t.arrive_day != null && t.arrive_day > t.depart_day && t.is_overnight === false)
    err(where, '跨日抵達但 is_overnight = false')
  for (const f of ['depart_time', 'arrive_time'])
    if (t[f] && !TIME_RE.test(t[f])) err(where, `${f} 格式錯誤`)
  if (t.plan_role === 'primary' && t.depart_day == null) err(where, '主行程交通必須有出發日')
  if (t.alternative_to_code) {
    ref(where, 'transports', t.alternative_to_code)
    const target = index.transports?.get(t.alternative_to_code)
    if (target && target.plan_role !== 'primary') err(where, 'alternative_to_code 必須指向主行程交通')
  }
  if (t.plan_role === 'reference' && t.alternative_to_code) err(where, 'reference 路線不可指定 alternative_to_code')
  if (t.plan_role === 'alternative' && !t.alternative_to_code) err(where, 'alternative 必須指定 alternative_to_code')
}

// ---- lodgings / attractions / activities / restaurants / vendors ----------
for (const l of need('lodgings')) {
  const where = `lodgings.${l.code}`
  if (!l.name_original) err(where, '必須保留 name_original')
  if (!l.name) err(where, '缺少 name')
  checkDay(where, 'check_in_day', l.check_in_day)
  checkDay(where, 'check_out_day', l.check_out_day)
}
for (const a of need('activities')) {
  const where = `activities.${a.code}`
  ref(where, 'vendors', a.vendor_code)
  for (const n of a.candidate_days ?? []) checkDay(where, 'candidate_days', n)
  for (const c of a.included_attraction_codes ?? []) ref(where, 'attractions', c)
}
for (const r of need('restaurants')) inEnum(`restaurants.${r.code}`, 'verification_status', r.verification_status)
for (const v of need('vendors')) {
  const where = `vendors.${v.code}`
  for (const rc of v.service_region_codes ?? []) ref(where, 'regions', rc)
  if ((v.phone || v.whatsapp || v.email) && v.contact_publishable !== true)
    err(where, '聯絡方式未確認可公開（contact_publishable 必須為 true）')
  if (v.contact_verification === 'verified' && !v.last_verified_on) err(where, 'verified 必須有 last_verified_on')
}

// ---- prices ---------------------------------------------------------------
for (const p of need('prices')) {
  const where = `prices.${p.code}`
  const subjects = PRICE_SUBJECTS.filter((k) => p[k] != null)
  if (subjects.length !== 1) err(where, `必須剛好連結一個項目，目前：${subjects.join(', ') || '無'}`)
  for (const k of subjects) ref(where, SUBJECT_TABLE[k], p[k])
  ref(where, 'vendors', p.vendor_code)
  inEnum(where, 'price_type', p.price_type)
  inEnum(where, 'unit', p.unit)
  inEnum(where, 'verification_status', p.verification_status)
  if (typeof p.amount !== 'number' || p.amount < 0) err(where, 'amount 必須是 >= 0 的數字')
  if (!currencies.has(p.currency)) err(where, `幣別不在支援清單：${p.currency}`)
  if (p.quoted_at && !PARTIAL_DATE_RE.test(p.quoted_at)) err(where, 'quoted_at 格式錯誤')
  if (p.group_size != null && !(Number.isInteger(p.group_size) && p.group_size > 0)) err(where, 'group_size 必須是正整數')
  if (p.price_type === 'historical_reference') {
    if (!p.quoted_at) err(where, '歷史價格必須有 quoted_at')
    if (p.verification_status === 'verified') err(where, '歷史參考價格不可標示為 verified')
  }
  if (p.unit === 'unknown' && !(p._review?.length || p.equivalent_of_code)) warn(where, 'unit 為 unknown，應在 _review 說明')
  if (/per_person/.test(p.unit) && p.group_size && !p.conditions) warn(where, '依人數平分的價格應註明條件')
  if (p.equivalent_of_code) {
    const base = index.prices?.get(p.equivalent_of_code)
    if (!base) err(where, `找不到 equivalent_of_code ${p.equivalent_of_code}`)
    else {
      if (base.equivalent_of_code) err(where, '等值價格不可串接')
      if (PRICE_SUBJECTS.some((k) => base[k] !== p[k])) err(where, '等值價格必須連結同一項目')
      if (base.currency === p.currency) err(where, '等值價格幣別必須不同')
    }
  }
  if (!p.original_text) warn(where, '建議保留 original_text 原文')
}

// ---- checklists -----------------------------------------------------------
for (const c of need('checklist_items')) {
  const where = `checklist_items.${c.code}`
  for (const n of c.day_numbers ?? []) checkDay(where, 'day_numbers', n)
  for (const rel of c.related ?? []) {
    const [table, code] = rel.split(':')
    ref(where, table, code)
  }
}

// ---- 重複偵測（同名或同路線）-----------------------------------------------
const dupKey = {
  transports: (t) => `${t.mode}|${t.operator}|${t.from_place}|${t.to_place}`,
  lodgings: (l) => String(l.name_original ?? l.name ?? l.code).toLowerCase(),
  attractions: (a) => String(a.name_en ?? a.name_zh ?? a.code).toLowerCase(),
  restaurants: (r) => String(r.name_original ?? r.name_en ?? r.name_zh ?? r.code).toLowerCase(),
}
const duplicates = []
for (const [table, keyFn] of Object.entries(dupKey)) {
  const seen = new Map()
  for (const r of need(table)) {
    const k = keyFn(r)
    if (seen.has(k)) duplicates.push(`${table}: ${seen.get(k)} ≈ ${r.code}`)
    else seen.set(k, r.code)
  }
}

// ---- 公開檔案的電話掃描 -----------------------------------------------------
// repo 是公開的：所有會被 git 追蹤的文字檔都不可含未授權的電話（private/ 除外）
function publicFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
      cwd: root,
      encoding: 'utf8',
    })
    return out.split('\n').filter(Boolean)
  } catch {
    return files.map((f) => join('data', 'seeds', f))
  }
}
for (const rel of publicFiles()) {
  if (rel.includes('/private/') || rel === 'package-lock.json' || !/\.(json|md|txt|csv|mjs|js|ts|tsx|ya?ml|html|css)$/.test(rel)) continue
  const full = join(root, rel)
  if (!existsSync(full)) continue
  const lines = readFileSync(full, 'utf8').split('\n')
  lines.forEach((line, i) => {
    if (looksLikePhone(line)) err(`${rel}:${i + 1}`, '含有電話號碼格式的字串；未確認可公開的聯絡方式只能放在 private/')
  })
}

// ---- 欄位層級驗證（Zod，src/schema）：驗證 seed-transform 轉換後的資料庫列 ------
{
  const rawTables = Object.fromEntries(
    Object.entries(tables).map(([t, records]) => [t, records.map((r) => { const copy = { ...r }; delete copy._file; return copy })]),
  )
  const transformed = transformSeeds(rawTables)
  for (const e of transformed.errors) err('seed-transform', e)
  const { schemas, error } = await loadSchemas()
  if (error) err('src/schema', error)
  else for (const e of validateRowsWithZod(schemas, transformed.rows, trip?.supported_currencies)) errors.push(e)
}

// ---- 統計 -----------------------------------------------------------------
const counts = Object.fromEntries(Object.entries(tables).map(([t, r]) => [t, r.length]))
const reviewCount = Object.values(tables).flat().reduce((n, r) => n + (r._review?.length ?? 0), 0)
const summary = {
  ok: errors.length === 0,
  trip: trip && { start: trip.start_date, end: trip.end_date, days: totalDays, last_day: dayDate(totalDays) },
  counts,
  total: Object.values(counts).reduce((a, b) => a + b, 0),
  review_items: reviewCount,
  duplicates,
  errors,
  warnings,
}

if (asJson) {
  console.log(JSON.stringify(summary, null, 2))
} else {
  console.log(`Seed 驗證：${files.length} 個檔案，共 ${summary.total} 筆`)
  for (const [t, n] of Object.entries(counts)) console.log(`  ${t.padEnd(16)} ${n}`)
  console.log(`待確認項目（_review）：${reviewCount}`)
  if (duplicates.length) console.log(`可能重複：\n  ${duplicates.join('\n  ')}`)
  if (warnings.length) console.log(`警告（${warnings.length}）：\n  ${warnings.join('\n  ')}`)
  if (errors.length) console.log(`錯誤（${errors.length}）：\n  ${errors.join('\n  ')}`)
  else console.log('✓ 全部通過')
}
process.exit(errors.length ? 1 : 0)
