import { describe, expect, it } from 'vitest'
import {
  deriveTripGeography,
  formatDayRanges,
  legPath,
  legStyle,
  type GeoInput,
} from './trip-geography'

// 以 seed 的結構（D01–D18 主行程）為藍本的 fixture：只放推導需要的欄位
const R = {
  cairo: 'r-cairo',
  bwd: 'r-bwd',
  aswan: 'r-aswan',
  abu: 'r-abu',
  kom: 'r-kom',
  edfu: 'r-edfu',
  esna: 'r-esna',
  luxor: 'r-luxor',
  hurghada: 'r-hurghada',
  siwa: 'r-siwa',
  matruh: 'r-matruh',
}

const day = (n: number) => ({
  id: `d${n}`,
  day_number: n,
  date: `2027-04-${String(n).padStart(2, '0')}`,
})

let seq = 0
const item = (
  dayNumber: number | null,
  over: Partial<GeoInput['items'][number]> = {},
): GeoInput['items'][number] => ({
  id: `i${++seq}`,
  day_id: dayNumber == null ? null : `d${dayNumber}`,
  sort_order: seq,
  status: 'planned',
  plan_role: 'primary',
  region_id: null,
  transport_id: null,
  lodging_id: null,
  attraction_id: null,
  activity_id: null,
  restaurant_id: null,
  ...over,
})

type T = NonNullable<GeoInput['transports']>[number]
const transport = (id: string, over: Partial<T>): T => ({
  id,
  status: 'planned',
  mode: null,
  from_region_id: null,
  to_region_id: null,
  depart_date: null,
  arrive_date: null,
  is_overnight: null,
  is_round_trip: false,
  ...over,
})

function fixture(): GeoInput {
  seq = 0
  const transports: T[] = [
    transport('t01', { mode: 'flight', to_region_id: R.cairo, is_overnight: true }),
    transport('t03', { from_region_id: R.cairo, to_region_id: R.bwd }),
    transport('t05', { mode: 'flight', from_region_id: R.cairo, to_region_id: R.aswan }),
    transport('t06', { from_region_id: R.aswan, to_region_id: R.abu, is_round_trip: true }),
    transport('t07', { mode: 'private_car', from_region_id: R.aswan, to_region_id: R.luxor }),
    transport('t12a', { mode: 'flight', from_region_id: R.hurghada, to_region_id: R.cairo }),
    transport('t12b', {
      mode: 'bus',
      from_region_id: R.cairo,
      to_region_id: R.siwa,
      depart_date: '2027-04-12',
      arrive_date: '2027-04-13',
      is_overnight: true,
    }),
    transport('t15', { from_region_id: R.siwa, to_region_id: R.cairo }),
    transport('t15alt', { from_region_id: R.siwa, to_region_id: R.matruh }),
    transport('t18', { mode: 'flight', from_region_id: R.cairo }),
  ]
  const items = [
    item(1, { transport_id: 't01' }),
    item(2, { region_id: R.cairo }),
    item(3, { transport_id: 't03' }),
    item(3, { region_id: R.bwd, activity_id: 'a-bwd' }),
    item(5, { transport_id: 't05' }),
    item(5, { region_id: R.aswan }),
    item(6, { region_id: R.abu }),
    item(6, { transport_id: 't06' }),
    item(7, { transport_id: 't07' }),
    item(7, { region_id: R.kom }),
    item(7, { region_id: R.edfu }),
    item(7, { region_id: R.esna }),
    item(12, { transport_id: 't12a' }),
    item(12, { transport_id: 't12b' }),
    item(13, { region_id: R.siwa }),
    item(15, { region_id: R.siwa }),
    item(15, { transport_id: 't15' }),
    item(15, { transport_id: 't15alt', plan_role: 'alternative', status: 'tentative' }),
    item(18, { transport_id: 't18' }),
    // 不列入：候選、已取消、尚未排入某天
    item(8, { region_id: R.luxor, status: 'candidate' }),
    item(9, { region_id: R.hurghada, status: 'cancelled' }),
    item(null, { region_id: R.luxor }),
  ]
  return {
    days: Array.from({ length: 18 }, (_, i) => day(i + 1)),
    items,
    transports,
    activities: [{ id: 'a-bwd', region_id: R.bwd }],
  }
}

const regionsOf = (input: GeoInput) =>
  Object.fromEntries(deriveTripGeography(input).days.map((d) => [d.dayNumber, d.regionIds]))

describe('deriveTripGeography：哪天在哪個區域', () => {
  it('依交通起訖、項目區域與連結的活動推導', () => {
    const r = regionsOf(fixture())
    expect(r[1]).toEqual([R.cairo]) // 航班只知道目的地
    expect(r[2]).toEqual([R.cairo])
    expect(r[3]).toEqual([R.cairo, R.bwd]) // 活動的區域來自 activity_id
    expect(r[5]).toEqual([R.cairo, R.aswan])
    expect(r[18]).toEqual([R.cairo])
  })

  it('一天的起點是第一段主方案交通的出發地（D06 先在阿斯旺）', () => {
    expect(regionsOf(fixture())[6]).toEqual([R.aswan, R.abu])
  })

  it('單一地面交通的途經點依項目順序插入（D07 阿斯旺 → 康孟波 → 埃德富 → 伊斯納 → 盧克索）', () => {
    const geo = deriveTripGeography(fixture())
    expect(geo.days[6]?.regionIds).toEqual([R.aswan, R.kom, R.edfu, R.esna, R.luxor])
    const leg = geo.legs.find((l) => l.transportId === 't07')
    expect(leg && legPath(leg)).toEqual([R.aswan, R.kom, R.edfu, R.esna, R.luxor])
  })

  it('飛機不加途經點；同一天兩段交通也不加', () => {
    const geo = deriveTripGeography(fixture())
    expect(geo.legs.find((l) => l.transportId === 't05')?.via).toEqual([])
    expect(geo.days[11]?.regionIds).toEqual([R.hurghada, R.cairo, R.siwa])
  })

  it('跨夜交通同時出現在出發日與抵達日', () => {
    const geo = deriveTripGeography(fixture())
    const d12 = geo.days[11]
    const d13 = geo.days[12]
    const bus = d12?.legs.find((l) => l.transportId === 't12b')
    expect(bus?.arriveDayNumber).toBe(13)
    expect(d13?.arrivingLegs.map((l) => l.transportId)).toEqual(['t12b'])
    expect(d13?.regionIds).toEqual([R.siwa])
    // D01 航班 arrive_date 未知：不推測抵達日
    expect(geo.legs.find((l) => l.transportId === 't01')?.arriveDayNumber).toBeNull()
  })

  it('替代方案只列為替代區域，不進主方案', () => {
    const d15 = deriveTripGeography(fixture()).days[14]
    expect(d15?.regionIds).toEqual([R.siwa, R.cairo])
    expect(d15?.alternativeRegionIds).toEqual([R.matruh])
    expect(d15?.legs.find((l) => l.transportId === 't15alt')?.role).toBe('alternative')
  })

  it('候選、已取消的項目不列入；推導不出時為空陣列（未指定區域）', () => {
    const r = regionsOf(fixture())
    expect(r[8]).toEqual([])
    expect(r[9]).toEqual([])
    expect(r[4]).toEqual([])
    expect(r[16]).toEqual([])
  })

  it('入住期間涵蓋當天的住宿（候選住宿不列入）', () => {
    const input = fixture()
    input.lodgings = [
      {
        id: 'l1',
        status: 'booked',
        region_id: R.luxor,
        check_in: '2027-04-08',
        check_out: '2027-04-10',
      },
      {
        id: 'l2',
        status: 'candidate',
        region_id: R.hurghada,
        check_in: '2027-04-10',
        check_out: '2027-04-12',
      },
    ]
    const r = regionsOf(input)
    expect(r[8]).toEqual([R.luxor])
    expect(r[9]).toEqual([R.luxor])
    expect(r[10]).toEqual([]) // check_out 當天不算；候選住宿不算
  })

  it('regionDays：每個區域出現的天數', () => {
    const geo = deriveTripGeography(fixture())
    expect(geo.regionDays.get(R.cairo)).toEqual([1, 2, 3, 5, 12, 15, 18])
    expect(geo.regionDays.get(R.matruh)).toBeUndefined()
  })
})

describe('legPath / legStyle / formatDayRanges', () => {
  it('起訖任一缺少時無法畫線', () => {
    const geo = deriveTripGeography(fixture())
    expect(legPath(geo.legs.find((l) => l.transportId === 't01')!)).toBeNull()
    expect(legPath(geo.legs.find((l) => l.transportId === 't18')!)).toBeNull()
  })

  it('交通方式 → 線型', () => {
    expect(legStyle({ mode: 'flight', overnight: false, role: 'primary' })).toBe('flight')
    expect(legStyle({ mode: 'bus', overnight: true, role: 'primary' })).toBe('overnight')
    expect(legStyle({ mode: 'private_car', overnight: false, role: 'primary' })).toBe('ground')
    expect(legStyle({ mode: 'cruise', overnight: true, role: 'primary' })).toBe('overnight')
    expect(legStyle({ mode: 'ferry', overnight: false, role: 'primary' })).toBe('water')
    expect(legStyle({ mode: null, overnight: false, role: 'primary' })).toBe('unknown')
    expect(legStyle({ mode: 'flight', overnight: false, role: 'alternative' })).toBe('alternative')
  })

  it('天數範圍', () => {
    expect(formatDayRanges([2, 3, 4])).toBe('D02–D04')
    expect(formatDayRanges([5, 1, 2, 3, 12, 15, 16, 3])).toBe('D01–D03、D05、D12、D15–D16')
    expect(formatDayRanges([])).toBe('')
  })
})
