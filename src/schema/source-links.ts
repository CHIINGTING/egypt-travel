import { auditedTable, chars, commonFields, defineTable, opt, pages, req, uuid } from './common.ts'

// source_links：共同欄位的 source_id 就是被連結的來源，因此必填
export const sourceLinks = defineTable({
  ...commonFields(),
  source_id: req(uuid),
  ref_table: req(auditedTable),
  ref_id: req(uuid),
  pages: opt(pages),
  note: opt(chars(1, 1000)),
})
