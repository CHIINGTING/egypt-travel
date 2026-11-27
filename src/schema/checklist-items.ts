import { z } from 'zod'
import {
  arrayOf,
  auditedTable,
  chars,
  commonFields,
  date,
  def,
  defineTable,
  opt,
  req,
  uuid,
} from './common.ts'

export const checklistCategory = z.enum([
  'flight',
  'transport',
  'lodging',
  'quote',
  'ticket',
  'itinerary',
  'documents',
  'budget',
  'safety',
  'packing',
  'planning',
])
export const checklistKind = z.enum(['missing_info', 'todo', 'packing'])

/** related 的元素：[{ table, id }]（DB 只檢查是陣列，前端寫入時檢查格式） */
export const relatedRef = z.strictObject({ table: auditedTable, id: uuid })

export const checklistItems = defineTable({
  ...commonFields(),
  title: req(chars(1, 300)),
  category: opt(checklistCategory),
  kind: def(checklistKind),
  related: opt(z.array(relatedRef)),
  dates: opt(arrayOf(date, 100)),
  owner_name: opt(chars(1, 100)),
  due_date: opt(date),
})
