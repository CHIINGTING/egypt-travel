// 行程頁與地圖首頁共用的資料：讀取各表（經 repo / TanStack Query），整理成畫面需要的結構。
import type { UseQueryResult } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useTableList } from '@/data/queries'
import type { Row } from '@/schema'
import { deriveTripGeography, type TripGeography } from '@/lib/trip-geography'

export type DayRow = Row<'days'>
export type ItemRow = Row<'itinerary_items'>
export type RegionRow = Row<'regions'>
export type TransportRow = Row<'transports'>
export type ActivityRow = Row<'activities'>
export type PriceRow = Row<'prices'>

export interface TripData {
  trip: Row<'trips'> | null
  /** 依 day_number 排序 */
  days: DayRow[]
  /** 每天的行程項目（依 sort_order，包含替代方案、已取消） */
  itemsByDay: Map<string, ItemRow[]>
  /** 尚未排入某天的項目 */
  unscheduled: ItemRow[]
  items: ItemRow[]
  regions: RegionRow[]
  regionsById: Map<string, RegionRow>
  transportsById: Map<string, TransportRow>
  lodgingsById: Map<string, Row<'lodgings'>>
  attractionsById: Map<string, Row<'attractions'>>
  activitiesById: Map<string, ActivityRow>
  restaurantsById: Map<string, Row<'restaurants'>>
  sourcesById: Map<string, Row<'sources'>>
  pricesById: Map<string, PriceRow>
  prices: PriceRow[]
  /** 候選活動：candidate_dates 包含當天、且當天沒有排入（不算入行程） */
  candidatesByDay: Map<string, ActivityRow[]>
  geography: TripGeography
}

const byId = <T extends { id: string }>(rows: readonly T[] | undefined) =>
  new Map((rows ?? []).map((r) => [r.id, r]))

export function buildTripData(input: {
  trips: Row<'trips'>[]
  days: DayRow[]
  items: ItemRow[]
  regions: RegionRow[]
  transports?: TransportRow[]
  lodgings?: Row<'lodgings'>[]
  attractions?: Row<'attractions'>[]
  activities?: ActivityRow[]
  restaurants?: Row<'restaurants'>[]
  sources?: Row<'sources'>[]
  prices?: PriceRow[]
}): TripData {
  const days = [...input.days].sort((a, b) => a.day_number - b.day_number)
  const items = [...input.items].sort(
    (a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id),
  )
  const dayIds = new Set(days.map((d) => d.id))
  const itemsByDay = new Map<string, ItemRow[]>(days.map((d) => [d.id, []]))
  const unscheduled: ItemRow[] = []
  for (const item of items) {
    if (item.day_id && dayIds.has(item.day_id)) itemsByDay.get(item.day_id)?.push(item)
    else unscheduled.push(item)
  }

  const candidatesByDay = new Map<string, ActivityRow[]>()
  for (const day of days) {
    if (!day.date) continue
    const scheduled = new Set(
      (itemsByDay.get(day.id) ?? [])
        .filter((i) => i.status !== 'cancelled')
        .map((i) => i.activity_id)
        .filter(Boolean),
    )
    const list = (input.activities ?? []).filter(
      (a) =>
        a.status !== 'cancelled' &&
        a.candidate_dates?.includes(day.date as string) &&
        !scheduled.has(a.id),
    )
    if (list.length) candidatesByDay.set(day.id, list)
  }

  const regions = [...input.regions].sort(
    (a, b) => a.sort_order - b.sort_order || a.code.localeCompare(b.code),
  )

  return {
    trip: input.trips[0] ?? null,
    days,
    itemsByDay,
    unscheduled,
    items,
    regions,
    regionsById: byId(regions),
    transportsById: byId(input.transports),
    lodgingsById: byId(input.lodgings),
    attractionsById: byId(input.attractions),
    activitiesById: byId(input.activities),
    restaurantsById: byId(input.restaurants),
    sourcesById: byId(input.sources),
    pricesById: byId(input.prices),
    prices: input.prices ?? [],
    candidatesByDay,
    geography: deriveTripGeography({
      days,
      items,
      transports: input.transports,
      lodgings: input.lodgings,
      attractions: input.attractions,
      activities: input.activities,
      restaurants: input.restaurants,
    }),
  }
}

/**
 * 讀取行程需要的所有表。trips、days、itinerary_items、regions 是必要的；
 * 其他表讀取失敗時仍顯示行程（只是少了連結的細節）。
 */
export function useTripData(): {
  data: TripData | undefined
  /** 第一個還沒有資料的必要 query（給 QueryState 顯示載入中／錯誤） */
  pending: UseQueryResult<unknown> | null
} {
  const trips = useTableList('trips')
  const days = useTableList('days')
  const items = useTableList('itinerary_items')
  const regions = useTableList('regions')
  const transports = useTableList('transports')
  const lodgings = useTableList('lodgings')
  const attractions = useTableList('attractions')
  const activities = useTableList('activities')
  const restaurants = useTableList('restaurants')
  const sources = useTableList('sources')
  const prices = useTableList('prices')

  const data = useMemo(() => {
    if (!trips.data || !days.data || !items.data || !regions.data) return undefined
    return buildTripData({
      trips: trips.data,
      days: days.data,
      items: items.data,
      regions: regions.data,
      transports: transports.data,
      lodgings: lodgings.data,
      attractions: attractions.data,
      activities: activities.data,
      restaurants: restaurants.data,
      sources: sources.data,
      prices: prices.data,
    })
  }, [
    trips.data,
    days.data,
    items.data,
    regions.data,
    transports.data,
    lodgings.data,
    attractions.data,
    activities.data,
    restaurants.data,
    sources.data,
    prices.data,
  ])

  const required = [trips, days, items, regions] as UseQueryResult<unknown>[]
  const pending = required.find((q) => q.data === undefined) ?? null
  return { data, pending }
}

export const regionName = (r: Pick<RegionRow, 'name_zh' | 'name_en' | 'code'> | undefined) =>
  r ? (r.name_zh ?? r.name_en ?? r.code) : '未知區域'
