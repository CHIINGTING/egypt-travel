import { chars, commonFields, defineTable, httpUrl, opt, req, uuid } from './common.ts'

export const links = defineTable({
  ...commonFields(),
  title: req(chars(1, 200)),
  url: req(httpUrl),
  category: opt(chars(1, 100)),
  region_id: opt(uuid),
})
