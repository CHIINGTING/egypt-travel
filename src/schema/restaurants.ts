import { z } from 'zod'
import {
  arrayOf,
  chars,
  commonFields,
  countNonNull,
  def,
  defineTable,
  httpUrl,
  opt,
  uuid,
  verificationStatus,
} from './common.ts'

export const restaurants = defineTable(
  {
    ...commonFields(),
    name_zh: opt(chars(1, 200)),
    name_en: opt(chars(1, 200)),
    name_original: opt(chars(1, 200)),
    region_id: opt(uuid),
    cuisine: opt(chars(1, 200)),
    recommended_dishes: opt(arrayOf(z.string(), 50)),
    address: opt(chars(1, 500)),
    map_url: opt(httpUrl),
    opening_hours: opt(chars(1, 1000)),
    menu_attachment_ids: opt(arrayOf(uuid, 50)),
    verification_status: def(verificationStatus),
  },
  (v, ctx) => {
    if (countNonNull(v.name_zh, v.name_en, v.name_original) < 1) {
      ctx.addIssue({ code: 'custom', path: ['name_zh'], message: '至少要有一個名稱' })
    }
  },
)
