import { z } from 'zod'
import { commonFields, currencyCode, date, defineTable, maxDecimals, req } from './common.ts'

export const exchangeRates = defineTable({
  ...commonFields(),
  currency: req(currencyCode),
  /** numeric(18, 8) > 0 */
  rate_to_base: req(z.number().finite().gt(0).lt(1e10).refine(maxDecimals(8), '最多 8 位小數')),
  as_of: req(date),
})
