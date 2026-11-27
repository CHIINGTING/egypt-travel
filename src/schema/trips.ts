import { z } from 'zod'
import {
  chars,
  checkOrder,
  commonFields,
  currencyCode,
  date,
  def,
  defineTable,
  ianaTz,
  omitKeys,
  opt,
  positiveInt,
  req,
  time,
} from './common.ts'

// trips：共同欄位，trip_id 除外
export const trips = defineTable(
  {
    ...omitKeys(commonFields(), 'trip_id'),
    title: req(chars(1, 200)),
    destination: opt(chars(1, 200)),
    start_date: opt(date),
    end_date: opt(date),
    departure_place: opt(chars(1, 200)),
    departure_local_time: opt(time),
    departure_tz: opt(ianaTz),
    timezone: def(ianaTz),
    base_currency: req(currencyCode),
    supported_currencies: req(z.array(currencyCode).min(1).max(20)),
    travelers_count: opt(positiveInt),
  },
  (v, ctx) => {
    checkOrder(ctx, v.start_date, v.end_date, 'end_date', '結束日期不可早於開始日期')
    if (
      v.base_currency != null &&
      v.supported_currencies != null &&
      !v.supported_currencies.includes(v.base_currency)
    ) {
      ctx.addIssue({ code: 'custom', path: ['base_currency'], message: '主幣別必須在支援幣別中' })
    }
  },
)
