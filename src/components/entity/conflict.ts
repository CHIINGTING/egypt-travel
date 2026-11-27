// 衝突比較畫面的資料整理（純函式，方便測試）
export interface ConflictRow {
  key: string
  label: string
  mine: string
  latest: string
  differs: boolean
}

export function displayValue(v: unknown): string {
  if (v === null || v === undefined || v === '') return '（空白）'
  if (Array.isArray(v)) return v.length ? v.join('、') : '（空白）'
  if (typeof v === 'boolean') return v ? '是' : '否'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/** 只列出「你修改的欄位」，並標示與最新內容不同的欄位 */
export function conflictRows(
  mine: Record<string, unknown>,
  latest: Record<string, unknown>,
  labels: Record<string, string> = {},
  format: (key: string, value: unknown) => string = (_k, v) => displayValue(v),
): ConflictRow[] {
  return Object.keys(mine).map((key) => {
    const a = format(key, mine[key])
    const b = format(key, latest[key])
    return { key, label: labels[key] ?? key, mine: a, latest: b, differs: a !== b }
  })
}

/** [3, 5] → 'p.3, 5'；沒有頁碼時為 null */
export const formatPages = (pages: readonly number[] | null | undefined) =>
  pages && pages.length ? `p.${pages.join(', ')}` : null
