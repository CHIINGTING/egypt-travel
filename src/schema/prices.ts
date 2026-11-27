import { z } from 'zod'
import {
  chars,
  checkOrder,
  commonFields,
  countNonNull,
  currencyCode,
  date,
  def,
  defineTable,
  maxDecimals,
  money,
  NUMERIC_12_2_MAX,
  omitKeys,
  opt,
  partialDate,
  positiveInt,
  priceType,
  priceUnit,
  req,
  uuid,
  verificationStatus,
} from './common.ts'

/** 價格連結的項目欄位：剛好一個（prices_exactly_one_subject） */
export const PRICE_SUBJECT_FIELDS = [
  'transport_id',
  'lodging_id',
  'activity_id',
  'attraction_id',
  'restaurant_id',
  'essential_id',
  'product_id',
] as const

// prices：沒有 status、sort_order
export const prices = defineTable(
  {
    ...omitKeys(commonFields(), 'status', 'sort_order'),
    transport_id: opt(uuid),
    lodging_id: opt(uuid),
    activity_id: opt(uuid),
    attraction_id: opt(uuid),
    restaurant_id: opt(uuid),
    essential_id: opt(uuid),
    product_id: opt(uuid),
    vendor_id: opt(uuid),
    price_type: req(priceType),
    option_label: opt(chars(1, 200)),
    /** numeric(12, 2) >= 0；不四捨五入原始金額，因此最多 2 位小數 */
    amount: req(money.min(0)),
    currency: req(currencyCode),
    unit: req(priceUnit),
    group_size: opt(positiveInt),
    /** numeric(12, 2) > 0 */
    quantity: opt(
      z.number().finite().gt(0).max(NUMERIC_12_2_MAX).refine(maxDecimals(2), '最多 2 位小數'),
    ),
    conditions: opt(chars(1, 2000)),
    includes: opt(chars(1, 2000)),
    excludes: opt(chars(1, 2000)),
    original_text: opt(chars(1, 5000)),
    quoted_at: opt(partialDate),
    last_verified_on: opt(date),
    valid_from: opt(date),
    valid_to: opt(date),
    verification_status: def(verificationStatus),
    equivalent_of_id: opt(uuid),
  },
  (v, ctx) => {
    const n = countNonNull(...PRICE_SUBJECT_FIELDS.map((k) => v[k]))
    if (n !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['transport_id'],
        message: `價格必須剛好連結一個項目（目前 ${n} 個）`,
      })
    }
    if (v.price_type === 'historical_reference') {
      if (v.quoted_at == null) {
        ctx.addIssue({ code: 'custom', path: ['quoted_at'], message: '歷史參考價格必須有報價日期' })
      }
      if (v.verification_status === 'verified') {
        ctx.addIssue({
          code: 'custom',
          path: ['verification_status'],
          message: '歷史參考價格不可標示為已查證',
        })
      }
    }
    checkOrder(ctx, v.valid_from, v.valid_to, 'valid_to', '有效期限結束日不可早於開始日')
    if (v.equivalent_of_id != null && v.equivalent_of_id === v.id) {
      ctx.addIssue({ code: 'custom', path: ['equivalent_of_id'], message: '不可指向自己' })
    }
  },
)
