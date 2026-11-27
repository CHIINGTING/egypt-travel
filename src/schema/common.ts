// Zod 共用定義。規格：docs/DATA_SCHEMA.md §1、§2、§8、§11。
// 長度、範圍、必填必須與 supabase/migrations/*_entities.sql 的 CHECK constraint 一致。
//
// 注意：本目錄的檔案也會被 scripts/validate-seeds.mjs 以 Node 的 TypeScript type stripping 直接載入，
// 因此只能 import 'zod' 與相對路徑（必須寫 .ts 副檔名），不可使用 '@/' alias 或 import.meta.env。

import { z } from 'zod'
import { zhTW } from 'zod/locales'

z.config(zhTW())

// ---------------------------------------------------------------------------
// Enums（public schema 的 enum type 與 text + CHECK）
// ---------------------------------------------------------------------------
export const ITEM_STATUSES = [
  'candidate',
  'tentative',
  'planned',
  'booked',
  'done',
  'cancelled',
] as const
export const itemStatus = z.enum(ITEM_STATUSES)

export const transportMode = z.enum([
  'flight',
  'train',
  'bus',
  'private_car',
  'taxi',
  'cruise',
  'ferry',
  'tour_vehicle',
  'walk',
  'other',
])

export const sourceKind = z.enum([
  'organizer_itinerary',
  'pdf',
  'web',
  'screenshot',
  'flight_confirmation',
  'hotel_quote',
  'timetable',
  'whatsapp_quote',
  'official_site',
  'email',
  'manual',
  'other',
])

export const priceType = z.enum([
  'historical_reference',
  'estimate',
  'latest_quote',
  'negotiated',
  'official',
  'actual_paid',
])

export const priceUnit = z.enum([
  'per_person',
  'per_person_night',
  'per_room_night',
  'per_room_stay',
  'per_vehicle',
  'per_boat',
  'per_ride',
  'per_group',
  'per_item',
  'per_hour',
  'total',
  'unknown',
])

export const verificationStatus = z.enum(['unverified', 'verified', 'outdated', 'disputed'])

/** 與 app.audited_tables() 相同（也是 source_links / attachments.ref_table 的值域） */
export const AUDITED_TABLES = [
  'trips',
  'regions',
  'sources',
  'source_links',
  'attachments',
  'days',
  'itinerary_items',
  'transports',
  'lodgings',
  'attractions',
  'activities',
  'restaurants',
  'vendors',
  'prices',
  'essentials',
  'products',
  'links',
  'exchange_rates',
  'checklist_items',
] as const
export const auditedTable = z.enum(AUDITED_TABLES)

// ---------------------------------------------------------------------------
// 值的格式
// ---------------------------------------------------------------------------

/** PostgreSQL char_length() 以字元（code point）計算，不是 UTF-16 code unit */
export const charLength = (s: string) => [...s].length

/** text + check (char_length between min and max)。不允許空字串時 min = 1 */
export const chars = (min: number, max: number) =>
  z.string().refine((s) => {
    const n = charLength(s)
    return n >= min && n <= max
  }, `長度必須介於 ${min}–${max} 字`)

export const code = chars(1, 100)
export const httpUrl = chars(1, 2000).regex(/^https?:\/\//, '網址必須以 http:// 或 https:// 開頭')
export const phone = chars(1, 50)
export const email = chars(3, 254).regex(/.@./s, 'email 格式不正確')
/** IANA 時區名稱（只檢查字元，不檢查是否存在） */
export const ianaTz = chars(1, 64).regex(/^[A-Za-z0-9_+/-]+$/, '時區格式不正確')
/** 只知道年或年月的日期：2025、2025-08、2025-08-15 */
export const partialDate = z
  .string()
  .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, '日期格式必須是 YYYY、YYYY-MM 或 YYYY-MM-DD')
export const currencyCode = z.string().regex(/^[A-Z]{3}$/, '幣別必須是 3 個大寫英文字母')
export const sha256 = z.string().regex(/^[0-9a-f]{64}$/, 'sha256 必須是 64 個小寫十六進位字元')

/** uuid（不檢查 RFC version / variant，與 PostgreSQL uuid 型別相同） */
export const uuid = z.guid()
/** date：YYYY-MM-DD，且必須是存在的日期 */
export const date = z.iso.date()
/** time：HH:MM 或 HH:MM:SS（PostgreSQL 回傳 HH:MM:SS） */
export const time = z
  .string()
  .regex(/^(([01]\d|2[0-3]):[0-5]\d(:[0-5]\d(\.\d{1,6})?)?|24:00(:00)?)$/, '時間格式必須是 HH:MM')
/** timestamptz（由資料庫回傳的字串） */
export const timestamptz = z.string().min(1)

// 以運算式表示，避免長數字被 seed:validate 的電話號碼掃描誤判
const INT4_MAX = 2 ** 31 - 1
export const int4 = z
  .number()
  .int()
  .min(-(2 ** 31))
  .max(INT4_MAX)
/** integer > 0 */
export const positiveInt = z.number().int().min(1).max(INT4_MAX)
/** double precision（排序用） */
export const sortOrder = z.number().finite()

/** 小數位數不超過 n 位（numeric(p, n) 會四捨五入多出的位數，前端必須先擋下） */
export const maxDecimals = (n: number) => (x: number) => {
  const scaled = x * 10 ** n
  return Math.abs(scaled - Math.round(scaled)) < 1e-6
}

/** numeric(12, 2) 的上限：10^10 − 0.01 */
export const NUMERIC_12_2_MAX = 1e10 - 0.01

/** numeric(12, 2) */
export const money = z
  .number()
  .finite()
  .max(NUMERIC_12_2_MAX)
  .refine(maxDecimals(2), '最多 2 位小數')

/** 陣列：不可含 null、最多 max 個 */
export const arrayOf = <T extends z.ZodType>(item: T, max: number) => z.array(item).max(max)
/** source_pages / pages：每個元素 > 0、最多 100 個 */
export const pages = arrayOf(positiveInt, 100)

// ---------------------------------------------------------------------------
// defineTable：由欄位定義產生 Row / Insert / Patch
// ---------------------------------------------------------------------------
//   req：not null、沒有 default        Row: T            Insert: 必填
//   def：not null、有 default          Row: T            Insert: 可省略
//   opt：nullable                      Row: T | null     Insert: 可省略、可為 null
//   sys：由 trigger 維護（version、created_at、updated_at）     只出現在 Row
//   gen：generated column（lodgings.nights）                  只出現在 Row（nullable）

type Kind = 'req' | 'def' | 'opt' | 'sys' | 'gen'
export interface Field<T extends z.ZodType = z.ZodType, K extends Kind = Kind> {
  schema: T
  kind: K
}

export const req = <T extends z.ZodType>(schema: T): Field<T, 'req'> => ({ schema, kind: 'req' })
export const def = <T extends z.ZodType>(schema: T): Field<T, 'def'> => ({ schema, kind: 'def' })
export const opt = <T extends z.ZodType>(schema: T): Field<T, 'opt'> => ({ schema, kind: 'opt' })
export const sys = <T extends z.ZodType>(schema: T): Field<T, 'sys'> => ({ schema, kind: 'sys' })
export const gen = <T extends z.ZodType>(schema: T): Field<T, 'gen'> => ({ schema, kind: 'gen' })

type Fields = Record<string, Field>

type RowShape<F extends Fields> = {
  [K in keyof F]: F[K] extends Field<infer T, infer Kd>
    ? Kd extends 'opt' | 'gen'
      ? z.ZodNullable<T>
      : T
    : never
}

type InsertKeys<F extends Fields> = {
  [K in keyof F]: F[K] extends Field<z.ZodType, 'sys' | 'gen'> ? never : K
}[keyof F]

type InsertShape<F extends Fields> = {
  [K in InsertKeys<F>]: F[K] extends Field<infer T, infer Kd>
    ? Kd extends 'req'
      ? T
      : Kd extends 'def'
        ? z.ZodOptional<T>
        : z.ZodOptional<z.ZodNullable<T>>
    : never
}

/** Patch 不可修改的欄位：主鍵、所屬 trip、code（trigger 也會擋）、deleted_at（只能用 softDelete / undelete） */
export const PATCH_EXCLUDED = ['id', 'trip_id', 'code', 'deleted_at'] as const
type PatchExcluded = (typeof PATCH_EXCLUDED)[number]

type PatchShape<F extends Fields> = {
  [K in Exclude<InsertKeys<F>, PatchExcluded>]: z.ZodOptional<InsertShape<F>[K]>
}

/** 由 trigger 維護的欄位：前端不可設定 */
export const SYSTEM_FIELDS = ['version', 'created_at', 'updated_at'] as const

type RowOutput<F extends Fields> = z.output<z.ZodObject<RowShape<F>>>
type Rule<F extends Fields> = (value: Partial<RowOutput<F>>, ctx: z.RefinementCtx) => void

export function defineTable<F extends Fields>(fields: F, rules?: Rule<F>) {
  const rowShape: Record<string, z.ZodType> = {}
  const insertShape: Record<string, z.ZodType> = {}
  const patchShape: Record<string, z.ZodType> = {}
  for (const [key, { schema, kind }] of Object.entries(fields)) {
    rowShape[key] = kind === 'opt' || kind === 'gen' ? schema.nullable() : schema
    if (kind === 'sys' || kind === 'gen') continue
    const insertField =
      kind === 'req' ? schema : kind === 'def' ? schema.optional() : schema.nullable().optional()
    insertShape[key] = insertField
    if (!(PATCH_EXCLUDED as readonly string[]).includes(key)) {
      patchShape[key] = kind === 'req' ? schema.optional() : insertField
    }
  }

  const refine = <S extends z.ZodObject>(s: S): S =>
    rules ? (s.superRefine((v, ctx) => rules(v as Partial<RowOutput<F>>, ctx)) as S) : s

  return {
    fields,
    Row: refine(z.object(rowShape as RowShape<F>)),
    /** strict：未知欄位（包含 version、created_at、updated_at）一律視為錯誤，不會被默默丟掉 */
    Insert: refine(z.strictObject(insertShape as InsertShape<F>)),
    /** 只檢查個別欄位；跨欄位規則（例如價格剛好連結一個項目）由 DB CHECK 把關 */
    Patch: z.strictObject(patchShape as PatchShape<F>),
  }
}

// ---------------------------------------------------------------------------
// 共同欄位（DATA_SCHEMA §2）
// ---------------------------------------------------------------------------
export function commonFields() {
  return {
    id: def(uuid),
    trip_id: req(uuid),
    code: opt(code),
    sort_order: def(sortOrder),
    status: def(itemStatus),
    notes: opt(chars(1, 5000)),
    source_id: opt(uuid),
    source_pages: opt(pages),
    version: sys(z.number().int()),
    created_at: sys(timestamptz),
    updated_at: sys(timestamptz),
    deleted_at: opt(timestamptz),
  }
}

/** 跨欄位規則 helper：a、b 都有值時 a <= b（字串日期可直接比較） */
export function checkOrder(
  ctx: z.RefinementCtx,
  a: string | null | undefined,
  b: string | null | undefined,
  path: string,
  message: string,
  strict = false,
) {
  if (a == null || b == null) return
  if (strict ? b <= a : b < a) ctx.addIssue({ code: 'custom', path: [path], message })
}

export const countNonNull = (...values: unknown[]) => values.filter((v) => v != null).length

/** 回傳去掉指定 key 的新物件（例如 trips 沒有 trip_id） */
export function omitKeys<T extends object, K extends keyof T>(obj: T, ...keys: K[]): Omit<T, K> {
  const out = { ...obj }
  for (const k of keys) delete out[k]
  return out
}
