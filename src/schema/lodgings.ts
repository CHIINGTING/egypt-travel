import { z } from 'zod'
import {
  chars,
  checkOrder,
  commonFields,
  date,
  defineTable,
  gen,
  httpUrl,
  int4,
  opt,
  phone,
  positiveInt,
  req,
  time,
  uuid,
} from './common.ts'

export const lodgings = defineTable(
  {
    ...commonFields(),
    name: req(chars(1, 200)),
    name_original: opt(chars(1, 200)),
    name_canonical: opt(chars(1, 200)),
    region_id: opt(uuid),
    platform: opt(chars(1, 100)),
    booking_url: opt(httpUrl),
    address: opt(chars(1, 500)),
    map_url: opt(httpUrl),
    phone: opt(phone),
    check_in: opt(date),
    check_out: opt(date),
    /** generated always as (check_out - check_in) */
    nights: gen(int4),
    check_in_time: opt(time),
    check_out_time: opt(time),
    rooms: opt(positiveInt),
    guests: opt(positiveInt),
    room_type: opt(chars(1, 200)),
    breakfast_included: opt(z.boolean()),
    cancellation_policy: opt(chars(1, 2000)),
  },
  (v, ctx) => {
    checkOrder(ctx, v.check_in, v.check_out, 'check_out', '退房日期必須晚於入住日期', true)
  },
)
