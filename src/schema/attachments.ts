import { z } from 'zod'
import {
  auditedTable,
  chars,
  commonFields,
  defineTable,
  opt,
  positiveInt,
  req,
  uuid,
} from './common.ts'

export const ATTACHMENT_MAX_BYTES = 20971520
export const attachmentMimeType = z.enum([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
])

export const attachments = defineTable(
  {
    ...commonFields(),
    storage_path: req(chars(1, 500)),
    original_filename: opt(chars(1, 300)),
    mime_type: opt(attachmentMimeType),
    size_bytes: opt(z.number().int().min(0).max(ATTACHMENT_MAX_BYTES)),
    page_count: opt(positiveInt),
    title: opt(chars(1, 300)),
    ref_table: opt(auditedTable),
    ref_id: opt(uuid),
  },
  (v, ctx) => {
    if ((v.ref_table == null) !== (v.ref_id == null)) {
      ctx.addIssue({
        code: 'custom',
        path: ['ref_id'],
        message: 'ref_table 與 ref_id 必須同時填寫或同時留空',
      })
    }
  },
)
