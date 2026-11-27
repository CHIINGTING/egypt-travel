// 日期顯示。資料庫的 date 是 'YYYY-MM-DD'（當地日期），以 UTC 計算避免受瀏覽器時區影響。

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']

function parse(date: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
}

/** '2027-04-01' → '4/1（四）'；格式不正確時原樣回傳；null → '待定' */
export function formatDay(date: string | null | undefined): string {
  if (!date) return '待定'
  const d = parse(date)
  if (!d) return date
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEKDAYS[d.getUTCDay()]}）`
}

/** '2027-04-01' → '2027/4/1（四）' */
export function formatFullDate(date: string | null | undefined): string {
  if (!date) return '待定'
  const d = parse(date)
  if (!d) return date
  return `${d.getUTCFullYear()}/${formatDay(date)}`
}

/** 包含頭尾的天數；任一為 null 時回傳 null */
export function daysInclusive(start: string | null | undefined, end: string | null | undefined) {
  const a = start ? parse(start) : null
  const b = end ? parse(end) : null
  if (!a || !b) return null
  return Math.round((b.getTime() - a.getTime()) / 86400000) + 1
}

/** 'D01' 樣式的天數標籤 */
export const dayLabel = (n: number) => `D${String(n).padStart(2, '0')}`

/** 最後同步時間（本機時區） */
export function formatSyncTime(ms: number): string {
  if (!ms) return '尚未同步'
  const d = new Date(ms)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
