// 行程畫面的文字格式（純函式）
import { dayLabel } from '@/lib/date'
import { PRICE_TYPE_LABELS, PRICE_UNIT_LABELS } from '@/lib/labels'
import type { Leg } from '@/lib/trip-geography'
import type { ItemRow, PriceRow, TripData } from './use-trip-data'

/** 跨夜交通的說明文字 */
export function overnightText(leg: Leg | undefined): string | null {
  if (!leg?.overnight) return null
  return leg.arriveDayNumber ? `跨夜，${dayLabel(leg.arriveDayNumber)} 抵達` : '跨夜（抵達日待定）'
}

const LINK_FIELDS = [
  ['transport_id', 'transport_id'],
  ['lodging_id', 'lodging_id'],
  ['attraction_id', 'attraction_id'],
  ['activity_id', 'activity_id'],
  ['restaurant_id', 'restaurant_id'],
] as const

/** 預估費用：只顯示選定的價格；沒有選定時列出可參考的價格筆數（不自行計算、不換算） */
export function priceSummary(item: ItemRow, data: TripData): string | null {
  const selected = item.selected_price_id ? data.pricesById.get(item.selected_price_id) : undefined
  if (selected) return formatPrice(selected)
  const related = data.prices.filter((p) =>
    LINK_FIELDS.some(([itemKey, priceKey]) => item[itemKey] && p[priceKey] === item[itemKey]),
  )
  if (!related.length) return null
  return `${related.length} 筆價格紀錄（尚未選定）`
}

export function formatPrice(p: PriceRow): string {
  const unit = PRICE_UNIT_LABELS[p.unit] ?? p.unit
  const type = PRICE_TYPE_LABELS[p.price_type] ?? p.price_type
  return `${p.amount} ${p.currency}／${unit}（${type}${p.quoted_at ? `，${p.quoted_at}` : ''}）`
}
