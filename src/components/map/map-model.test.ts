import { describe, expect, it, vi } from 'vitest'
import { buildTripData } from '@/components/itinerary/use-trip-data'
import { nextStatus } from '@/components/entity/status'
import { buildMapModel, dayIdsForRegion, highlightFor } from './map-model'

vi.mock('@/data/supabase', () => ({ supabase: null, isSupabaseConfigured: false }))

const base = {
  trip_id: 't',
  code: null,
  status: 'planned',
  notes: null,
  source_id: null,
  source_pages: null,
  version: 1,
  created_at: '',
  updated_at: '',
  deleted_at: null,
}
const region = (id: string, code: string, sort: number, visit = 'planned') => ({
  ...base,
  id,
  code,
  sort_order: sort,
  name_zh: code,
  name_en: null,
  visit_status: visit,
})
const day = (n: number) => ({
  ...base,
  id: `d${n}`,
  sort_order: n,
  day_number: n,
  date: `2027-04-0${n}`,
  location_label: null,
  plan_text: null,
  title: null,
  night_plan: null,
})
const item = (id: string, dayN: number, over: Record<string, unknown>) => ({
  ...base,
  id,
  sort_order: 1,
  day_id: `d${dayN}`,
  kind: 'activity',
  title: id,
  start_time: null,
  end_time: null,
  region_id: null,
  place_name: null,
  map_url: null,
  transport_id: null,
  lodging_id: null,
  attraction_id: null,
  activity_id: null,
  restaurant_id: null,
  plan_role: 'primary',
  alternative_to_id: null,
  covered_by_item_id: null,
  selected_price_id: null,
  ...over,
})
const transport = (id: string, from: string | null, to: string | null, mode: string | null) =>
  ({
    ...base,
    id,
    sort_order: 1,
    mode,
    from_region_id: from,
    to_region_id: to,
    depart_date: null,
    arrive_date: null,
    is_overnight: false,
    is_round_trip: false,
  }) as never

function data() {
  return buildTripData({
    trips: [],
    days: [day(1), day(2), day(3)] as never,
    regions: [
      region('rc', 'cairo', 1),
      region('ra', 'aswan', 2),
      region('rn', 'new-place', 3), // 沒有座標
      region('rm', 'marsa-matruh', 12, 'optional'),
      region('rs', 'sharm-el-sheikh', 90, 'reference_only'),
    ] as never,
    transports: [
      transport('t1', null, 'rc', 'flight'),
      transport('t2', 'rc', 'ra', 'flight'),
      transport('t3', 'ra', 'rm', null),
    ],
    items: [
      item('i1', 1, { transport_id: 't1' }),
      item('i2', 2, { transport_id: 't2' }),
      item('i3', 3, { region_id: 'rn' }),
      item('i4', 3, { transport_id: 't3', plan_role: 'alternative', alternative_to_id: 'i3' }),
    ] as never,
  })
}

describe('buildMapModel', () => {
  it('每個有座標的區域一個標記，標示天數範圍與樣式', () => {
    const m = buildMapModel(data())
    const byCode = Object.fromEntries(m.regions.map((r) => [r.name, r]))
    expect(byCode.cairo).toMatchObject({ dayText: 'D01–D02', tone: 'main' })
    expect(byCode.aswan).toMatchObject({ dayText: 'D02', tone: 'main' })
    expect(byCode['marsa-matruh']).toMatchObject({ dayText: '', tone: 'optional' })
    expect(byCode['sharm-el-sheikh']).toMatchObject({ tone: 'reference' })
  })

  it('沒有座標的區域不顯示標記，但列在 missingGeo', () => {
    const m = buildMapModel(data())
    expect(m.regions.map((r) => r.id)).not.toContain('rn')
    expect(m.missingGeo.map((r) => r.id)).toEqual(['rn'])
  })

  it('路線：起訖都有座標才畫；替代方案用替代樣式', () => {
    const m = buildMapModel(data())
    expect(m.legs.map((l) => [l.key, l.style])).toEqual([
      ['i2', 'flight'],
      ['i4', 'alternative'],
    ])
    expect(m.undrawnLegs).toBe(1) // D01 航班沒有出發區域
  })
})

describe('highlightFor / dayIdsForRegion（清單與地圖聯動）', () => {
  it('點某天：高亮該天的區域與交通，地圖飛到這些座標', () => {
    const d = data()
    const m = buildMapModel(d)
    const h = highlightFor(d, m, { kind: 'day', dayId: 'd2' })
    expect(h.regionIds).toEqual(['rc', 'ra'])
    expect(h.legKeys).toEqual(['i2'])
    expect(h.focus.length).toBeGreaterThanOrEqual(2)
  })

  it('點某區域：清單篩選出現該區域的天（含替代方案）', () => {
    const d = data()
    expect(dayIdsForRegion(d, 'rc')).toEqual(['d1', 'd2'])
    expect(dayIdsForRegion(d, 'rm')).toEqual(['d3'])
    const h = highlightFor(d, buildMapModel(d), { kind: 'region', regionId: 'ra' })
    expect(h.legKeys.sort()).toEqual(['i2', 'i4'])
  })

  it('沒有選取：地圖範圍為所有主行程區域', () => {
    const d = data()
    expect(highlightFor(d, buildMapModel(d), null).focus).toHaveLength(2)
  })
})

describe('nextStatus（點一下切換狀態）', () => {
  it('candidate → tentative → planned → booked → done → candidate；cancelled → candidate', () => {
    expect(
      ['candidate', 'tentative', 'planned', 'booked', 'done', 'cancelled'].map(nextStatus),
    ).toEqual(['tentative', 'planned', 'booked', 'done', 'candidate', 'candidate'])
  })
})
