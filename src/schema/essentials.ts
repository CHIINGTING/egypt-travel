import { z } from 'zod'
import { chars, commonFields, def, defineTable, opt, req, verificationStatus } from './common.ts'

export const essentialTopic = z.enum([
  'visa',
  'sim',
  'currency_exchange',
  'airport_transfer',
  'insurance',
  'transport_apps',
  'cash',
  'packing',
])

export const essentials = defineTable({
  ...commonFields(),
  topic: opt(essentialTopic),
  title: req(chars(1, 200)),
  content: opt(chars(1, 10000)),
  verification_status: def(verificationStatus),
})
