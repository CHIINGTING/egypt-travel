import { z } from 'zod'
import {
  arrayOf,
  chars,
  commonFields,
  date,
  def,
  defineTable,
  email,
  httpUrl,
  opt,
  phone,
  req,
  uuid,
  verificationStatus,
} from './common.ts'

export const vendors = defineTable(
  {
    ...commonFields(),
    name: req(chars(1, 200)),
    contact_person: opt(chars(1, 200)),
    phone: opt(phone),
    whatsapp: opt(phone),
    email: opt(email),
    website: opt(httpUrl),
    contact_publishable: def(z.boolean()),
    contact_verification: def(verificationStatus),
    service_region_ids: opt(arrayOf(uuid, 100)),
    services: opt(chars(1, 2000)),
    negotiation_notes: opt(chars(1, 5000)),
    last_contacted_on: opt(date),
    last_verified_on: opt(date),
  },
  (v, ctx) => {
    // 防止誤填（不是權限控制）：未確認可公開前不可填電話、WhatsApp、email
    if (!(v.contact_publishable ?? false)) {
      for (const key of ['phone', 'whatsapp', 'email'] as const) {
        if (v[key] != null) {
          ctx.addIssue({
            code: 'custom',
            path: [key],
            message: '聯絡方式未確認可公開（contact_publishable）前不可填寫',
          })
        }
      }
    }
  },
)
