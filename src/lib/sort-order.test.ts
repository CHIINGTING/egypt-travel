import { describe, expect, it } from 'vitest'
import { MIN_GAP, moveItem, sortOrderBetween } from './sort-order'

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
