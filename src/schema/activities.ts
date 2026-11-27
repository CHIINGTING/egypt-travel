import { z } from 'zod'
import {
  arrayOf,
  chars,
  commonFields,
  date,
  defineTable,
  opt,
  positiveInt,
  req,
  uuid,
} from './common.ts'

export const activityKind = z.enum([
  'desert_tour',
  'camel_ride',
  'boat',
  'private_car_tour',
  'balloon',
  'scuba_diving',
  'snorkeling',
  'other',
])

export const activities = defineTable({
  ...commonFields(),
  title: req(chars(1, 200)),
  kind: opt(activityKind),
  region_id: opt(uuid),
  vendor_id: opt(uuid),
  duration_minutes: opt(positiveInt),
  duration_text: opt(chars(1, 200)),
  candidate_dates: opt(arrayOf(date, 100)),
  included_attraction_ids: opt(arrayOf(uuid, 100)),
  includes: opt(chars(1, 5000)),
  excludes: opt(chars(1, 5000)),
  conditions: opt(chars(1, 5000)),
})
