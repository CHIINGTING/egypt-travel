import { describe, expect, it } from 'vitest'
import { cn } from './utils'

describe('cn', () => {
  it('合併 class 名稱並忽略 falsy 值', () => {
    expect(cn('px-2', false, undefined, 'py-1')).toBe('px-2 py-1')
  })

  it('後面的 Tailwind class 覆蓋衝突的前者', () => {
    expect(cn('px-2 text-sm', 'px-4')).toBe('text-sm px-4')
  })
})
