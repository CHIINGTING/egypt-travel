import { z } from 'zod'
import {
  arrayOf,
  chars,
  checkOrder,
  commonFields,
  date,
  def,
  defineTable,
  httpUrl,
  ianaTz,
  opt,
  positiveInt,
  time,
  transportMode,
  uuid,
} from './common.ts'

export const transportPlanRole = z.enum(['primary', 'alternative', 'reference'])

export const transports = defineTable(
  {
    ...commonFields(),
    mode: opt(transportMode),
    operator: opt(chars(1, 200)),
    service_number: opt(chars(1, 50)),
    from_place: opt(chars(1, 200)),
    to_place: opt(chars(1, 200)),
    from_station: opt(chars(1, 200)),
    to_station: opt(chars(1, 200)),
    from_region_id: opt(uuid),
    to_region_id: opt(uuid),
    depart_date: opt(date),
    depart_time: opt(time),
    depart_tz: opt(ianaTz),
    arrive_date: opt(date),
    arrive_time: opt(time),
    arrive_tz: opt(ianaTz),
    duration_minutes: opt(positiveInt),
    duration_text: opt(chars(1, 200)),
    is_round_trip: opt(z.boolean()),
    is_overnight: opt(z.boolean()),
    ticket_class: opt(chars(1, 200)),
    luggage_allowance: opt(chars(1, 500)),
    intermediate_stops: opt(arrayOf(z.string(), 50)),
    booking_url: opt(httpUrl),
    vendor_id: opt(uuid),
    plan_role: def(transportPlanRole),
    alternative_to_id: opt(uuid),
  },
  (v, ctx) => {
    checkOrder(ctx, v.depart_date, v.arrive_date, 'arrive_date', '抵達日期不可早於出發日期')
    if (v.alternative_to_id != null && v.alternative_to_id === v.id) {
      ctx.addIssue({ code: 'custom', path: ['alternative_to_id'], message: '不可指向自己' })
    }
  },
)
