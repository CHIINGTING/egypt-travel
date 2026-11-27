import { describe, expect, it } from 'vitest'
import { changedFields, emptyToNull, formSchemaFor, toTimeInput } from './form-schema'

describe('formSchemaFor：表單沿用 src/schema 的欄位規則（與 DB constraint 一致）', () => {
  const schema = formSchemaFor('days', ['title', 'night_plan', 'status', 'notes'])

  it('空白輸入 → null（DB 不允許空字串）', () => {
    const r = schema.parse({ title: '  ', night_plan: '', status: 'planned', notes: '' })
    expect(r).toEqual({ title: null, night_plan: null, status: 'planned', notes: null })
  })

  it('原文不修剪', () => {
    expect(
      schema.parse({ title: ' 開羅 ', night_plan: '', status: 'planned', notes: '' }).title,
    ).toBe(' 開羅 ')
  })

  it('長度上限與 DB 相同（days.title 1–200 字，以 code point 計）', () => {
    const ok = '𓂀'.repeat(200)
    expect(schema.safeParse({ title: ok, status: 'planned' }).success).toBe(true)
    expect(schema.safeParse({ title: ok + 'x', status: 'planned' }).success).toBe(false)
  })

  it('列舉值必須合法；必填欄位不可空白', () => {
    expect(schema.safeParse({ night_plan: 'hotel', status: 'planned' }).success).toBe(false)
    const r = schema.safeParse({ title: 'x', status: '' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['status'])
  })

  it('itinerary_items.title 必填', () => {
    const s = formSchemaFor('itinerary_items', ['title', 'start_time'])
    expect(s.safeParse({ title: '', start_time: '' }).success).toBe(false)
    expect(s.parse({ title: '菲萊神廟', start_time: '09:30' })).toEqual({
      title: '菲萊神廟',
      start_time: '09:30',
    })
    expect(s.safeParse({ title: 'x', start_time: '25:00' }).success).toBe(false)
  })

  it('未知欄位會丟出錯誤', () => {
    expect(() => formSchemaFor('days', ['nope'])).toThrow()
  })
})

describe('changedFields：編輯時只送出有變更的欄位', () => {
  it('HH:MM 與 HH:MM:SS 視為相同；空字串與 null 視為相同', () => {
    const original = { title: 'A', start_time: '19:40:00', notes: null, kind: 'activity' }
    expect(changedFields(original, { title: 'A', start_time: '19:40', notes: null })).toEqual({})
    expect(changedFields(original, { title: 'B', start_time: '20:00', notes: '備註' })).toEqual({
      title: 'B',
      start_time: '20:00',
      notes: '備註',
    })
    expect(changedFields(original, { title: null })).toEqual({ title: null })
  })

  it('toTimeInput / emptyToNull', () => {
    expect(toTimeInput('19:40:00')).toBe('19:40')
    expect(toTimeInput('19:40:30')).toBe('19:40:30')
    expect(toTimeInput(null)).toBeNull()
    expect(emptyToNull(' \n')).toBeNull()
    expect(emptyToNull('a')).toBe('a')
  })
})
