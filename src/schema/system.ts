import { z } from 'zod'
import { timestamptz, uuid } from './common.ts'

// anon 只能讀的表（沒有 Insert / Patch）

export const appSettings = {
  Row: z.object({
    id: z.number().int(),
    read_only: z.boolean(),
    write_limit_per_minute: z.number().int().min(1),
    max_rows_per_table: z.number().int().min(1),
    updated_at: timestamptz,
  }),
}

export const revisionOp = z.enum([
  'insert',
  'update',
  'soft_delete',
  'undelete',
  'restore',
  'hard_delete',
])

export const revisions = {
  Row: z.object({
    id: z.number().int(),
    table_name: z.string(),
    row_id: uuid,
    op: revisionOp,
    row_version: z.number().int().nullable(),
    old_data: z.json().nullable(),
    new_data: z.json().nullable(),
    changed_at: timestamptz,
  }),
}
