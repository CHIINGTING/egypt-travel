// 列舉值的中文顯示文字
export const NIGHT_PLAN_LABELS: Record<string, string> = {
  lodging: '住宿',
  overnight_transport: '夜間交通',
  in_flight: '機上過夜',
  tour_included: '行程含住宿',
  none: '不需住宿',
}

export const VISIT_STATUS_LABELS: Record<string, string> = {
  planned: '主行程',
  optional: '選擇性',
  reference_only: '僅供參考',
}

/** item_status（DATA_SCHEMA §2） */
export const STATUS_LABELS: Record<string, string> = {
  candidate: '候選',
  tentative: '待確認',
  planned: '計畫中',
  booked: '已預訂',
  done: '已完成',
  cancelled: '已取消',
}

/** 點一下狀態時的切換順序（REQUIREMENTS FR-2）；cancelled 只能從選單選擇 */
export const STATUS_CYCLE = ['candidate', 'tentative', 'planned', 'booked', 'done'] as const

export const ITINERARY_KIND_LABELS: Record<string, string> = {
  activity: '活動',
  transport: '交通',
  stay: '住宿',
  meal: '用餐',
  free: '自由活動',
  note: '備註',
}

export const PLAN_ROLE_LABELS: Record<string, string> = {
  primary: '主方案',
  alternative: '替代方案',
  reference: '參考',
}

export const TRANSPORT_MODE_LABELS: Record<string, string> = {
  flight: '飛機',
  train: '火車',
  bus: '巴士',
  private_car: '包車',
  taxi: '計程車',
  cruise: '遊輪',
  ferry: '渡輪',
  tour_vehicle: '行程車',
  walk: '步行',
  other: '其他',
}

export const VERIFICATION_LABELS: Record<string, string> = {
  unverified: '未查證',
  verified: '已查證',
  outdated: '已過時',
  disputed: '有爭議',
}

export const PRICE_UNIT_LABELS: Record<string, string> = {
  per_person: '每人',
  per_person_night: '每人每晚',
  per_room_night: '每房每晚',
  per_room_stay: '每房（整段住宿）',
  per_vehicle: '每車',
  per_boat: '每船',
  per_ride: '每趟',
  per_group: '每團',
  per_item: '每件',
  per_hour: '每小時',
  total: '總價',
  unknown: '單位不明',
}

export const PRICE_TYPE_LABELS: Record<string, string> = {
  historical_reference: '歷史參考',
  estimate: '估價',
  latest_quote: '最新報價',
  negotiated: '議價',
  official: '官方價格',
  actual_paid: '實付',
}
