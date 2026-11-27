import { z } from 'zod'
import {
  arrayOf,
  chars,
  code,
  commonFields,
  date,
  def,
  defineTable,
  httpUrl,
  opt,
  partialDate,
  positiveInt,
  req,
  sha256,
  sourceKind,
  uuid,
  verificationStatus,
} from './common.ts'

export const redistribution = z.enum(['permitted', 'not_permitted', 'unknown'])

export const sources = defineTable({
  ...commonFields(),
  code: req(code),
  kind: req(sourceKind),
  title: req(chars(1, 300)),
  author: opt(chars(1, 200)),
  original_filename: opt(chars(1, 300)),
  sha256: opt(sha256),
  published_at: opt(partialDate),
  imported_on: opt(date),
  url: opt(httpUrl),
  page_count: opt(positiveInt),
  description: opt(chars(1, 5000)),
  verification_status: def(verificationStatus),
  redistribution: def(redistribution),
  attachment_id: opt(uuid),
  region_ids: opt(arrayOf(uuid, 100)),
})
