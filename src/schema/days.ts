import { z } from 'zod'
import { chars, commonFields, date, defineTable, opt, req } from './common.ts'

export const nightPlan = z.enum([
  'lodging',
  'overnight_transport',
  'in_flight',
  'tour_included',
  'none',
])

export const days = defineTable({
  ...commonFields(),
  day_number: req(z.number().int().min(1).max(366)),
  date: opt(date),
  location_label: opt(chars(1, 500)),
  plan_text: opt(chars(1, 5000)),
  title: opt(chars(1, 200)),
  night_plan: opt(nightPlan),
})
