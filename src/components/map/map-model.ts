// 地圖要畫的東西（純函式，不 import leaflet，方便測試、不增加主 bundle）
import type { TripData, RegionRow } from '@/components/itinerary/use-trip-data'
import { regionName } from '@/components/itinerary/use-trip-data'
import { regionGeo, type LabelDirection } from '@/lib/region-geo'
import { formatDayRanges, legPath, legStyle, type LegStyle } from '@/lib/trip-geography'

export type LatLng = [number, number]

export type RegionTone = 'main' | 'idle' | 'optional' | 'reference'

export interface MapRegion {
  id: string
  name: string
  latLng: LatLng
  label: LabelDirection
  /** 'D02–D04、D16' 樣式；沒有排入任何一天時為空字串 */
  dayText: string
  tone: RegionTone
}

export interface MapLeg {
  key: string
  dayId: string
  dayNumber: number
  points: LatLng[]
  style: LegStyle
  regionIds: string[]
}

export interface MapModel {
  regions: MapRegion[]
  legs: MapLeg[]
  /** 行程中出現、但沒有座標（code 不在 region-geo 對照表）的區域 */
  missingGeo: RegionRow[]
  /** 無法畫在地圖上的交通段數（起訖點不明或沒有座標） */
  undrawnLegs: number
}

export function buildMapModel(data: TripData): MapModel {
  const { regionDays } = data.geography
  const regions: MapRegion[] = []
  const missingGeo: RegionRow[] = []
  const usedAsAlternative = new Set(data.geography.days.flatMap((d) => d.alternativeRegionIds))

  for (const r of data.regions) {
    const geo = regionGeo(r.code)
    const days = regionDays.get(r.id) ?? []
    if (!geo) {
      if (days.length || usedAsAlternative.has(r.id)) missingGeo.push(r)
      continue
    }
    const tone: RegionTone =
      r.visit_status === 'reference_only'
        ? 'reference'
        : r.visit_status === 'optional'
          ? 'optional'
          : days.length
            ? 'main'
            : 'idle'
    regions.push({
      id: r.id,
      name: regionName(r),
      latLng: geo.latLng,
      label: geo.label,
      dayText: formatDayRanges(days),
      tone,
    })
  }

  const legs: MapLeg[] = []
  let undrawnLegs = 0
  for (const leg of data.geography.legs) {
    const path = legPath(leg)
    const points = path?.map((id) => regionGeo(data.regionsById.get(id)?.code)?.latLng)
    if (!path || !points || points.some((p) => !p)) {
      undrawnLegs++
      continue
    }
    legs.push({
      key: leg.key,
      dayId: leg.dayId,
      dayNumber: leg.dayNumber,
      points: points as LatLng[],
      style: legStyle(leg),
      regionIds: path,
    })
  }

  return { regions, legs, missingGeo, undrawnLegs }
}

/** 圖例（顏色與線型也在 TripMap 使用） */
export const LEG_STYLES: Record<
  LegStyle,
  { label: string; color: string; dashArray?: string; weight: number; opacity: number }
> = {
  ground: { label: '陸路', color: '#ea580c', weight: 4, opacity: 0.9 },
  overnight: { label: '夜車／跨夜', color: '#7c3aed', dashArray: '1 8', weight: 5, opacity: 0.9 },
  flight: { label: '飛機', color: '#2563eb', dashArray: '10 8', weight: 3, opacity: 0.9 },
  water: { label: '水路', color: '#0891b2', weight: 4, opacity: 0.9 },
  unknown: { label: '交通方式待定', color: '#64748b', dashArray: '4 6', weight: 3, opacity: 0.9 },
  alternative: {
    label: '替代方案',
    color: '#a78bfa',
    dashArray: '3 7',
    weight: 2,
    opacity: 0.8,
  },
}

export type MapSelection =
  { kind: 'day'; dayId: string } | { kind: 'region'; regionId: string } | null

export interface Highlight {
  regionIds: string[]
  legKeys: string[]
  /** 地圖要飛到的座標（沒有選取時為所有主行程區域） */
  focus: LatLng[]
}

/** 點某天 → 高亮該天的區域與交通；點某區域 → 高亮該區域與經過它的交通 */
export function highlightFor(data: TripData, model: MapModel, sel: MapSelection): Highlight {
  const pointOf = new Map(model.regions.map((r) => [r.id, r.latLng]))
  const points = (ids: readonly string[]) =>
    ids.map((id) => pointOf.get(id)).filter((p): p is LatLng => p !== undefined)

  if (sel?.kind === 'day') {
    const geo = data.geography.days.find((d) => d.dayId === sel.dayId)
    const regionIds = geo ? [...geo.regionIds, ...geo.alternativeRegionIds] : []
    const legKeys = geo ? [...geo.legs, ...geo.arrivingLegs].map((l) => l.key) : []
    const legPoints = model.legs.filter((l) => legKeys.includes(l.key)).flatMap((l) => l.points)
    return { regionIds, legKeys, focus: [...points(regionIds), ...legPoints] }
  }
  if (sel?.kind === 'region') {
    const legKeys = model.legs.filter((l) => l.regionIds.includes(sel.regionId)).map((l) => l.key)
    return { regionIds: [sel.regionId], legKeys, focus: points([sel.regionId]) }
  }
  const main = model.regions.filter((r) => r.tone === 'main').map((r) => r.id)
  return {
    regionIds: [],
    legKeys: [],
    focus: points(main.length ? main : model.regions.map((r) => r.id)),
  }
}

/** 某區域出現的天（主方案或替代方案） */
export function dayIdsForRegion(data: TripData, regionId: string): string[] {
  return data.geography.days
    .filter((d) => d.regionIds.includes(regionId) || d.alternativeRegionIds.includes(regionId))
    .map((d) => d.dayId)
}
