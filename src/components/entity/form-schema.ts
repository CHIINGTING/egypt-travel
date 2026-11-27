// 表單用的 Zod schema：直接沿用 src/schema 的欄位定義（與 DB constraint 一致），
// 只多做一件事：表單的空白輸入 → null（DB 不允許空字串，未知值一律為 null）。
import { z } from 'zod'
import { schemas, type Field, type TableName } from '@/schema'

/** 空白（含只有空白字元）、undefined → null；其他值原樣保留，不修剪原文 */
export const emptyToNull = (v: unknown) =>
  v === undefined || (typeof v === 'string' && v.trim() === '') ? null : v

export function formSchemaFor(table: TableName, keys: readonly string[]) {
  const fields = schemas[table].fields as Record<string, Field>
  const shape: Record<string, z.ZodType> = {}
  for (const key of keys) {
    const field = fields[key]
    if (!field) throw new Error(`${table} 沒有欄位 ${key}`)
    if (field.kind === 'opt') {
      shape[key] = z.preprocess(emptyToNull, field.schema.nullable())
    } else {
      // req / def：必填
      shape[key] = z.preprocess(
        (v) => (emptyToNull(v) === null ? undefined : v),
        field.schema.optional().refine((v) => v !== undefined, '必填'),
      )
    }
  }
  return z.object(shape)
}

/** time 欄位：資料庫回傳 HH:MM:SS，<input type="time"> 使用 HH:MM */
export const toTimeInput = (v: unknown) =>
  typeof v === 'string' && /^\d{2}:\d{2}:00$/.test(v) ? v.slice(0, 5) : v

/** 比較時把 HH:MM 與 HH:MM:SS 視為相同 */
function normalize(v: unknown): unknown {
  if (v === undefined || v === '') return null
  if (typeof v === 'string' && /^\d{2}:\d{2}$/.test(v)) return `${v}:00`
  return v
}

/** 只回傳與原始資料不同的欄位（編輯時只送出真的有變更的欄位） */
export function changedFields(
  original: Record<string, unknown>,
  values: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(values)) {
    if (JSON.stringify(normalize(v)) !== JSON.stringify(normalize(original[k]))) out[k] = v
  }
  return out
}
