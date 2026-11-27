import { z } from 'zod'
import {
  chars,
  commonFields,
  countNonNull,
  def,
  defineTable,
  httpUrl,
  opt,
  req,
  time,
  uuid,
} from './common.ts'

export const itineraryKind = z.enum(['activity', 'transport', 'stay', 'meal', 'free', 'note'])
export const itineraryPlanRole = z.enum(['primary', 'alternative'])

/** 行程項目可連結的項目欄位：最多一個（itinerary_items_at_most_one_link） */
export const ITINERARY_LINK_FIELDS = [
  'transport_id',
  'lodging_id',
  'attraction_id',
  'activity_id',
  'restaurant_id',
] as const

export const itineraryItems = defineTable(
  {
    ...commonFields(),
    day_id: opt(uuid),
    kind: req(itineraryKind),
    title: req(chars(1, 200)),
    start_time: opt(time),
    end_time: opt(time),
    region_id: opt(uuid),
    place_name: opt(chars(1, 200)),
    map_url: opt(httpUrl),
    transport_id: opt(uuid),
    lodging_id: opt(uuid),
    attraction_id: opt(uuid),
    activity_id: opt(uuid),
    restaurant_id: opt(uuid),
    plan_role: def(itineraryPlanRole),
    alternative_to_id: opt(uuid),
    covered_by_item_id: opt(uuid),
    selected_price_id: opt(uuid),
  },
  (v, ctx) => {
    if (countNonNull(...ITINERARY_LINK_FIELDS.map((k) => v[k])) > 1) {
      ctx.addIssue({ code: 'custom', path: ['transport_id'], message: '最多只能連結一個項目' })
    }
    if (v.plan_role === 'alternative' && v.alternative_to_id == null) {
      ctx.addIssue({
        code: 'custom',
        path: ['alternative_to_id'],
        message: '替代方案必須指定替代哪個項目',
      })
    }
    for (const key of ['alternative_to_id', 'covered_by_item_id'] as const) {
      if (v[key] != null && v[key] === v.id) {
        ctx.addIssue({ code: 'custom', path: [key], message: '不可指向自己' })
      }
    }
  },
)
