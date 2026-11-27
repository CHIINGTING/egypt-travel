// 拖曳排序的 sort_order 計算（ARCHITECTURE §4.3）：
// 移到 A、B 之間時取 (A + B) / 2，只更新被移動的那一筆；間距小於 MIN_GAP 時整個清單重新編號。

export const MIN_GAP = 1e-6

/**
 * prev、next 之間的新 sort_order。null 表示沒有前一筆／後一筆。
 * 間距太小（需要重新編號）時回傳 null。
 */
export function sortOrderBetween(prev: number | null, next: number | null): number | null {
  if (prev == null && next == null) return 1
  if (prev == null) return (next as number) - 1
  if (next == null) return prev + 1
  if (next - prev < MIN_GAP) return null
  return (prev + next) / 2
}

/** 把 list[from] 移到 to 的位置（回傳新陣列，不修改原陣列） */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list]
  const [item] = out.splice(from, 1)
  if (item === undefined) return out
  out.splice(to, 0, item)
  return out
}
