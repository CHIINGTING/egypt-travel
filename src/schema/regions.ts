import { z } from 'zod'
import { chars, code, commonFields, defineTable, omitKeys, opt, req } from './common.ts'

export const visitStatus = z.enum(['planned', 'optional', 'reference_only'])

// regions：沒有 status（用 visit_status）；code 必填
export const regions = defineTable({
  ...omitKeys(commonFields(), 'status'),
  code: req(code),
  name_zh: opt(chars(1, 200)),
  name_en: opt(chars(1, 200)),
  visit_status: opt(visitStatus),
})
