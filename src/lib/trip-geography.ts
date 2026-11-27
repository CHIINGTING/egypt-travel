// 「哪天在哪個區域」與地圖路線：全部從資料庫資料推導，不寫死行程。
//
// 推導來源（依優先順序）：
//   1. 當天的 itinerary_items（依 sort_order）：
//      - 連到 transports 的項目 → from_region_id、（途經）、to_region_id
//      - 其他項目 → itinerary_items.region_id，以及連到的 lodgings / attractions / activities /
//        restaurants 的 region_id
//   2. 前一天出發、今天抵達的跨夜交通（transports.is_overnight 且 arrive_date = 當天）→ to_region_id
//   3. 入住期間涵蓋當天的 lodgings（check_in <= date < check_out）→ region_id
//
// 不列入：status 為 candidate（未納入計畫）或 cancelled 的項目、被刪除的資料（repo.list 已排除）。
// plan_role = alternative 的項目只列為「替代方案區域」，不畫進主路線。
// 推導不出區域時回傳空陣列，畫面顯示「未指定區域」，不猜測。
//
// 途經（via）：當天只有一段主方案的地面交通（非飛機）時，當天其他項目所在、但不是起訖點的區域
// 視為途經點，依項目順序插入路線中（例如 D07 阿斯旺 → 康孟波 → 埃德富 → 伊斯納 → 盧克索）。
import type { Row } from '@/schema'

type Day = Pick<Row<'days'>, 'id' | 'day_number' | 'date'>
type Item = Pick<
  Row<'itinerary_items'>,
  | 'id'
  | 'day_id'
  | 'sort_order'
  | 'status'
  | 'plan_role'
  | 'region_id'
  | 'transport_id'
  | 'lodging_id'
  | 'attraction_id'
  | 'activity_id'
  | 'restaurant_id'
>
type Transport = Pick<
  Row<'transports'>,
  | 'id'
  | 'status'
  | 'mode'
  | 'from_region_id'
  | 'to_region_id'
  | 'depart_date'
  | 'arrive_date'
  | 'is_overnight'
  | 'is_round_trip'
>
type Lodging = Pick<Row<'lodgings'>, 'id' | 'status' | 'region_id' | 'check_in' | 'check_out'>
interface WithRegion {
  id: string
  region_id: string | null
}

export interface GeoInput {
  days: readonly Day[]
  items: readonly Item[]
  transports?: readonly Transport[]
  lodgings?: readonly Lodging[]
  attractions?: readonly WithRegion[]
  activities?: readonly WithRegion[]
  restaurants?: readonly WithRegion[]
}

export type TransportModeValue = Row<'transports'>['mode']

export interface Leg {
  /** 唯一鍵（itinerary item id） */
  key: string
  dayId: string
  dayNumber: number
  itemId: string
  transportId: string
  fromRegionId: string | null
  toRegionId: string | null
  /** 途經區域（不含起訖點） */
  via: string[]
  mode: TransportModeValue
  overnight: boolean
  roundTrip: boolean
  role: 'primary' | 'alternative'
  /** 跨夜交通的抵達日（day_number）；不跨夜或抵達日不在行程中時為 null */
  arriveDayNumber: number | null
}

export interface DayGeography {
  dayId: string
  dayNumber: number
  /** 主方案的區域（依當天順序、不重複）；空陣列 = 未指定區域 */
  regionIds: string[]
  /** 只出現在替代方案中的區域 */
  alternativeRegionIds: string[]
  /** 當天出發的交通（主方案與替代方案） */
  legs: Leg[]
  /** 前一天（或更早）出發、當天抵達的跨夜交通 */
  arrivingLegs: Leg[]
}

export interface TripGeography {
  /** 依 day_number 排序 */
  days: DayGeography[]
  /** 所有交通路段，依天數與項目順序 */
  legs: Leg[]
  /** region id → 主方案中出現的天數（day_number，遞增） */
  regionDays: Map<string, number[]>
}

/** 不列入行程推導的狀態 */
export const INACTIVE_STATUSES: readonly string[] = ['candidate', 'cancelled']

const isActive = (row: { status?: string | null }) => !INACTIVE_STATUSES.includes(row.status ?? '')

function distinct(ids: readonly (string | null | undefined)[]): string[] {
  const out: string[] = []
  for (const id of ids) if (id && !out.includes(id)) out.push(id)
  return out
}

const byOrder = (a: Item, b: Item) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)

export function deriveTripGeography(input: GeoInput): TripGeography {
  const index = <T extends { id: string }>(rows: readonly T[] | undefined) =>
    new Map((rows ?? []).map((r) => [r.id, r]))
  const transports = index(input.transports)
  const lodgings = index(input.lodgings)
  const attractions = index(input.attractions)
  const activities = index(input.activities)
  const restaurants = index(input.restaurants)

  const days = [...input.days].sort((a, b) => a.day_number - b.day_number)
  const dayByDate = new Map(days.filter((d) => d.date).map((d) => [d.date as string, d]))

  const itemsByDay = new Map<string, Item[]>()
  for (const item of input.items) {
    if (!item.day_id || !isActive(item)) continue
    const list = itemsByDay.get(item.day_id) ?? []
    list.push(item)
    itemsByDay.set(item.day_id, list)
  }

  const transportOf = (item: Item) => {
    const t = item.transport_id ? transports.get(item.transport_id) : undefined
    return t && isActive(t) ? t : undefined
  }

  /** 非交通項目的區域 */
  function placeRegions(item: Item): string[] {
    return distinct([
      item.region_id,
      item.lodging_id ? lodgings.get(item.lodging_id)?.region_id : null,
      item.attraction_id ? attractions.get(item.attraction_id)?.region_id : null,
      item.activity_id ? activities.get(item.activity_id)?.region_id : null,
      item.restaurant_id ? restaurants.get(item.restaurant_id)?.region_id : null,
    ])
  }

  const out: DayGeography[] = days.map((d) => ({
    dayId: d.id,
    dayNumber: d.day_number,
    regionIds: [],
    alternativeRegionIds: [],
    legs: [],
    arrivingLegs: [],
  }))
  const geoByDayId = new Map(out.map((g) => [g.dayId, g]))
  const allLegs: Leg[] = []

  // 第一輪：建立每天出發的路段（跨夜抵達要先知道）
  const primaryByDay = new Map<string, Item[]>()
  for (const day of days) {
    const items = [...(itemsByDay.get(day.id) ?? [])].sort(byOrder)
    const primary = items.filter((i) => i.plan_role !== 'alternative')
    primaryByDay.set(day.id, primary)
    const primaryTransports = primary.filter((i) => transportOf(i))
    const nonTransportRegions = distinct(
      primary.filter((i) => !transportOf(i)).flatMap((i) => placeRegions(i)),
    )

    for (const item of items) {
      const t = transportOf(item)
      if (!t) continue
      const role = item.plan_role === 'alternative' ? 'alternative' : 'primary'
      const via =
        role === 'primary' && primaryTransports.length === 1 && t.mode !== 'flight'
          ? nonTransportRegions.filter((r) => r !== t.from_region_id && r !== t.to_region_id)
          : []
      const arriveDay =
        t.is_overnight && t.arrive_date && t.depart_date && t.arrive_date > t.depart_date
          ? dayByDate.get(t.arrive_date)
          : undefined
      const leg: Leg = {
        key: item.id,
        dayId: day.id,
        dayNumber: day.day_number,
        itemId: item.id,
        transportId: t.id,
        fromRegionId: t.from_region_id,
        toRegionId: t.to_region_id,
        via,
        mode: t.mode,
        overnight: t.is_overnight === true,
        roundTrip: t.is_round_trip === true,
        role,
        arriveDayNumber: arriveDay && arriveDay.id !== day.id ? arriveDay.day_number : null,
      }
      allLegs.push(leg)
      geoByDayId.get(day.id)?.legs.push(leg)
      if (arriveDay && arriveDay.id !== day.id) geoByDayId.get(arriveDay.id)?.arrivingLegs.push(leg)
    }
  }

  // 第二輪：每天的區域
  for (const day of days) {
    const geo = geoByDayId.get(day.id) as DayGeography
    const primary = primaryByDay.get(day.id) ?? []
    const stops: (string | null)[] = []

    for (const leg of geo.arrivingLegs) if (leg.role === 'primary') stops.push(leg.toRegionId)
    // 一天的起點：第一段主方案交通的出發地
    const firstLeg = geo.legs.find((l) => l.role === 'primary')
    if (firstLeg) stops.push(firstLeg.fromRegionId)

    const viaOfDay = new Set(geo.legs.flatMap((l) => l.via))
    for (const item of primary) {
      const leg = geo.legs.find((l) => l.itemId === item.id)
      if (leg) {
        stops.push(leg.fromRegionId, ...leg.via, leg.toRegionId)
        if (item.region_id) stops.push(item.region_id)
      } else {
        // 途經點已在交通路段中依順序加入
        for (const r of placeRegions(item)) if (!viaOfDay.has(r)) stops.push(r)
      }
    }

    if (day.date) {
      for (const l of lodgings.values()) {
        if (!isActive(l) || !l.region_id || !l.check_in || !l.check_out) continue
        if (l.check_in <= day.date && day.date < l.check_out) stops.push(l.region_id)
      }
    }
    geo.regionIds = distinct(stops)

    const alternative: (string | null)[] = []
    for (const leg of geo.legs) {
      if (leg.role === 'alternative') alternative.push(leg.fromRegionId, leg.toRegionId)
    }
    for (const leg of geo.arrivingLegs) {
      if (leg.role === 'alternative') alternative.push(leg.toRegionId)
    }
    for (const item of itemsByDay.get(day.id) ?? []) {
      if (item.plan_role === 'alternative' && !transportOf(item)) {
        alternative.push(...placeRegions(item))
      }
    }
    geo.alternativeRegionIds = distinct(alternative).filter((r) => !geo.regionIds.includes(r))
  }

  const regionDays = new Map<string, number[]>()
  for (const geo of out) {
    for (const r of geo.regionIds) {
      const list = regionDays.get(r) ?? []
      list.push(geo.dayNumber)
      regionDays.set(r, list)
    }
  }

  return { days: out, legs: allLegs, regionDays }
}

/** 路段在地圖上的座標序列（起點、途經、終點）；起訖任一缺少時回傳 null（無法畫線） */
export function legPath(leg: Leg): string[] | null {
  if (!leg.fromRegionId || !leg.toRegionId) return null
  if (leg.fromRegionId === leg.toRegionId && leg.via.length === 0) return null
  return [leg.fromRegionId, ...leg.via, leg.toRegionId]
}

/** [1,2,3,5,7,8] → 'D01–D03、D05、D07–D08' */
export function formatDayRanges(dayNumbers: readonly number[]): string {
  const sorted = [...new Set(dayNumbers)].sort((a, b) => a - b)
  const label = (n: number) => `D${String(n).padStart(2, '0')}`
  const parts: string[] = []
  for (let i = 0; i < sorted.length;) {
    let j = i
    while (j + 1 < sorted.length && sorted[j + 1] === (sorted[j] as number) + 1) j++
    const a = sorted[i] as number
    const b = sorted[j] as number
    parts.push(a === b ? label(a) : `${label(a)}–${label(b)}`)
    i = j + 1
  }
  return parts.join('、')
}

/** 路段樣式分類（地圖線型與圖例） */
export type LegStyle = 'flight' | 'overnight' | 'ground' | 'water' | 'unknown' | 'alternative'

export function legStyle(leg: Pick<Leg, 'mode' | 'overnight' | 'role'>): LegStyle {
  if (leg.role === 'alternative') return 'alternative'
  if (leg.mode === 'flight') return 'flight'
  if (leg.overnight) return 'overnight'
  if (leg.mode === 'cruise' || leg.mode === 'ferry') return 'water'
  if (leg.mode == null) return 'unknown'
  return 'ground'
}
