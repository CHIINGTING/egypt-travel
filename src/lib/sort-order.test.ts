import { describe, expect, it } from 'vitest'
import {
  MIN_GAP,
  moveItem,
  nextSortOrder,
  sortOrderAfterLast,
  sortOrderBetween,
} from './sort-order'

describe('sortOrderBetween', () => {
  it('中間值、頭、尾、空清單', () => {
    expect(sortOrderBetween(1, 2)).toBe(1.5)
    expect(sortOrderBetween(null, 2)).toBe(1)
    expect(sortOrderBetween(3, null)).toBe(4)
    expect(sortOrderBetween(null, null)).toBe(1)
  })

  it('間距小於 MIN_GAP 時回傳 null（需要重新編號）', () => {
    expect(sortOrderBetween(1, 1 + MIN_GAP / 2)).toBeNull()
    expect(sortOrderBetween(1, 1)).toBeNull()
  })
})

describe('moveItem', () => {
  it('移動並回傳新陣列', () => {
    const list = ['a', 'b', 'c']
    expect(moveItem(list, 2, 0)).toEqual(['c', 'a', 'b'])
    expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(list).toEqual(['a', 'b', 'c'])
  })
})

describe('sortOrderAfterLast（新增到最後）', () => {
  it('最大值 + 1；空清單為 1；不受陣列順序影響', () => {
    expect(sortOrderAfterLast([])).toBe(1)
    expect(sortOrderAfterLast([{ sort_order: 3 }, { sort_order: 1.5 }])).toBe(4)
    expect(sortOrderAfterLast([{ sort_order: -2 }])).toBe(-1)
  })
})

describe('nextSortOrder（複製時排在原資料之後）', () => {
  const list = [
    { id: 'c', sort_order: 3 },
    { id: 'a', sort_order: 1 },
    { id: 'b', sort_order: 2 },
  ]
  it('依 sort_order 找下一筆', () => {
    expect(nextSortOrder(list, 'a')).toBe(2)
    expect(nextSortOrder(list, 'b')).toBe(3)
  })
  it('最後一筆或找不到時為 null', () => {
    expect(nextSortOrder(list, 'c')).toBeNull()
    expect(nextSortOrder(list, 'x')).toBeNull()
  })
  it('與 sortOrderBetween 搭配：複本落在原資料與下一筆之間', () => {
    expect(sortOrderBetween(1, nextSortOrder(list, 'a'))).toBe(1.5)
    expect(sortOrderBetween(3, nextSortOrder(list, 'c'))).toBe(4)
  })
})
