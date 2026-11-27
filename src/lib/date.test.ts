import { describe, expect, it } from 'vitest'
import { dayLabel, daysInclusive, formatDay, formatFullDate } from './date'

describe('date', () => {
  it('formatDay：月/日（星期），不受時區影響', () => {
    expect(formatDay('2027-04-01')).toBe('4/1（四）')
    expect(formatDay('2027-04-18')).toBe('4/18（日）')
    expect(formatDay(null)).toBe('待定')
    expect(formatDay('2027-04')).toBe('2027-04')
  })

  it('formatFullDate', () => {
    expect(formatFullDate('2027-04-01')).toBe('2027/4/1（四）')
  })

  it('daysInclusive：包含頭尾', () => {
    expect(daysInclusive('2027-04-01', '2027-04-18')).toBe(18)
    expect(daysInclusive('2027-04-01', null)).toBeNull()
  })

  it('dayLabel', () => {
    expect(dayLabel(1)).toBe('D01')
    expect(dayLabel(18)).toBe('D18')
  })
})
