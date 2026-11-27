import {
  chars,
  commonFields,
  countNonNull,
  defineTable,
  httpUrl,
  opt,
  positiveInt,
  uuid,
} from './common.ts'

export const attractions = defineTable(
  {
    ...commonFields(),
    name_zh: opt(chars(1, 200)),
    name_en: opt(chars(1, 200)),
    region_id: opt(uuid),
    map_url: opt(httpUrl),
    url: opt(httpUrl),
    opening_hours: opt(chars(1, 1000)),
    duration_minutes: opt(positiveInt),
    booking_url: opt(httpUrl),
  },
  (v, ctx) => {
    if (countNonNull(v.name_zh, v.name_en) < 1) {
      ctx.addIssue({ code: 'custom', path: ['name_zh'], message: '中文或英文名稱至少填一個' })
    }
  },
)
