// 近似座標，僅用於地圖顯示，非行程資料。
//
// 以 regions.code 對應城市／地點的近似中心（公開地理資訊，取小數點後 2–4 位）。
// 資料庫的 regions 沒有經緯度欄位，這裡只是讓地圖知道標記要放哪裡；
// 不可用來推算距離、交通時間或任何行程內容。新增的 region（code 不在此表）
// 仍會出現在行程清單中，只是地圖上不顯示標記。

export type LabelDirection = 'left' | 'right' | 'top' | 'bottom'

export interface RegionGeo {
  /** [緯度, 經度] */
  latLng: [number, number]
  /** 標籤放在標記的哪一邊（尼羅河谷的區域很接近，左右交錯避免重疊） */
  label: LabelDirection
}

export const REGION_GEO: Readonly<Record<string, RegionGeo>> = {
  cairo: { latLng: [30.0444, 31.2357], label: 'right' },
  giza: { latLng: [29.9792, 31.1342], label: 'left' },
  // 黑白沙漠：取拜哈里耶綠洲與白沙漠之間的大略位置
  'black-white-desert': { latLng: [27.8, 28.4], label: 'right' },
  aswan: { latLng: [24.0889, 32.8998], label: 'right' },
  'abu-simbel': { latLng: [22.3372, 31.6258], label: 'right' },
  'kom-ombo': { latLng: [24.4521, 32.9284], label: 'left' },
  edfu: { latLng: [24.9781, 32.8733], label: 'right' },
  esna: { latLng: [25.2934, 32.5541], label: 'left' },
  luxor: { latLng: [25.6872, 32.6396], label: 'right' },
  hurghada: { latLng: [27.2579, 33.8116], label: 'right' },
  siwa: { latLng: [29.2032, 25.5195], label: 'right' },
  'marsa-matruh': { latLng: [31.3543, 27.2373], label: 'right' },
  'sharm-el-sheikh': { latLng: [27.9158, 34.3299], label: 'right' },
  dahab: { latLng: [28.5091, 34.5136], label: 'right' },
}

/** 地圖預設範圍（埃及全境），[[南, 西], [北, 東]] */
export const EGYPT_BOUNDS: [[number, number], [number, number]] = [
  [22.0, 24.7],
  [31.7, 35.0],
]

export const regionGeo = (code: string | null | undefined): RegionGeo | null =>
  (code && REGION_GEO[code]) || null
