import { TRANSPORT_MODE_LABELS } from '@/lib/labels'
import { regionName, type ItemRow, type TripData } from './use-trip-data'

const time = (t: string | null | undefined) => (t ? t.slice(0, 5) : null)

/** 行程項目連到的交通／住宿／景點／活動／餐廳的摘要（唯讀；這些資料的編輯在 Phase 4 的各模組頁） */
export function LinkedSummary({ item, data }: { item: ItemRow; data: TripData }) {
  const lines: string[] = []
  const t = item.transport_id ? data.transportsById.get(item.transport_id) : undefined
  if (t) {
    const mode = t.mode ? TRANSPORT_MODE_LABELS[t.mode] : '交通方式待定'
    const route = `${t.from_place ?? regionName(data.regionsById.get(t.from_region_id ?? ''))} → ${
      t.to_place ?? regionName(data.regionsById.get(t.to_region_id ?? ''))
    }`
    const dep = time(t.depart_time)
    const arr = time(t.arrive_time)
    const extra = [t.operator, t.service_number].filter(Boolean).join(' ')
    lines.push(
      [
        `${mode}：${route}`,
        t.is_round_trip ? '（來回）' : '',
        dep ? `，${dep} 出發` : '',
        arr ? `，${arr} 抵達` : '',
        extra ? `，${extra}` : '',
      ].join(''),
    )
    if (t.intermediate_stops?.length) lines.push(`途經：${t.intermediate_stops.join('、')}`)
  }
  const l = item.lodging_id ? data.lodgingsById.get(item.lodging_id) : undefined
  if (l) lines.push(`住宿：${l.name}`)
  const at = item.attraction_id ? data.attractionsById.get(item.attraction_id) : undefined
  if (at) lines.push(`景點：${at.name_zh ?? at.name_en ?? ''}`)
  const ac = item.activity_id ? data.activitiesById.get(item.activity_id) : undefined
  if (ac) lines.push(`活動：${ac.title}`)
  const re = item.restaurant_id ? data.restaurantsById.get(item.restaurant_id) : undefined
  if (re) lines.push(`餐廳：${re.name_zh ?? re.name_en ?? re.name_original ?? ''}`)
  if (!lines.length) return null
  return (
    <div className="space-y-0.5 text-sm text-muted-foreground">
      {lines.map((line, i) => (
        <p key={i} className="break-words">
          {line}
        </p>
      ))}
    </div>
  )
}
