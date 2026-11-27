import { chars, commonFields, defineTable, httpUrl, opt, req, uuid } from './common.ts'

export const products = defineTable({
  ...commonFields(),
  name: req(chars(1, 200)),
  category: opt(chars(1, 100)),
  store: opt(chars(1, 200)),
  region_id: opt(uuid),
  url: opt(httpUrl),
})
