import { describe, expect, it } from 'vitest'
import { CACHE_MAX_AGE, createQueryClient } from './query-client'

const MAX_TIMEOUT = 2 ** 31 - 1

describe('query client', () => {
  it('gcTime 不超過 setTimeout 上限（否則快取會立刻被回收）且 >= persister maxAge', () => {
    const gcTime = createQueryClient().getDefaultOptions().queries?.gcTime
    expect(CACHE_MAX_AGE).toBeLessThanOrEqual(MAX_TIMEOUT)
    expect(gcTime).toBeLessThanOrEqual(MAX_TIMEOUT)
    expect(gcTime).toBeGreaterThanOrEqual(CACHE_MAX_AGE)
  })

  it('快取至少保留 18 天（整段旅程）', () => {
    expect(CACHE_MAX_AGE).toBeGreaterThanOrEqual(18 * 24 * 60 * 60 * 1000)
  })
})
