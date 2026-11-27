// @vitest-environment jsdom
import '@/test/dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RepoError } from './errors'
import { useDuplicateRow, useReorder, useSoftDeleteWithUndo } from './mutations'
import { queryKeys } from './queries'

const repoMock = vi.hoisted(() => ({
  softDelete: vi.fn(),
  undelete: vi.fn(),
  reorder: vi.fn(),
  duplicate: vi.fn(),
}))
vi.mock('./repo', () => ({ repo: repoMock }))

const notifyMock = vi.hoisted(() => ({
  success: vi.fn(),
  info: vi.fn(),
  error: vi.fn(),
  undo: vi.fn(),
}))
vi.mock('@/lib/notify', () => ({ notify: notifyMock, UNDO_DURATION_MS: 5000 }))

function setup() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const key = queryKeys.list('itinerary_items')
  qc.setQueryData(key, [
    { id: 'a', version: 2, sort_order: 1, title: 'A' },
    { id: 'b', version: 1, sort_order: 2, title: 'B' },
  ])
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  )
  return { qc, key, wrapper }
}

beforeEach(() => {
  for (const f of [...Object.values(repoMock), ...Object.values(notifyMock)]) f.mockReset()
})

describe('useSoftDeleteWithUndo', () => {
  it('刪除帶 version、畫面立即移除、Toast 復原時以刪除後的 version 呼叫 undelete', async () => {
    const { qc, key, wrapper } = setup()
    repoMock.softDelete.mockResolvedValue({ id: 'a', version: 3, deleted_at: 'x' })
    repoMock.undelete.mockResolvedValue({ id: 'a', version: 4, deleted_at: null })
    const { result } = renderHook(() => useSoftDeleteWithUndo('itinerary_items'), { wrapper })

    let ok = false
    await act(async () => {
      ok = await result.current({ id: 'a', version: 2 }, 'A')
    })
    expect(ok).toBe(true)
    expect(repoMock.softDelete).toHaveBeenCalledWith('itinerary_items', 'a', 2)
    expect((qc.getQueryData(key) as { id: string }[]).map((r) => r.id)).toEqual(['b'])

    expect(notifyMock.undo).toHaveBeenCalledTimes(1)
    const [message, onUndo] = notifyMock.undo.mock.calls[0] as [string, () => void]
    expect(message).toBe('已刪除「A」')
    await act(async () => {
      onUndo()
      await Promise.resolve()
    })
    expect(repoMock.undelete).toHaveBeenCalledWith('itinerary_items', 'a', 3)
    await vi.waitFor(() => expect(notifyMock.success).toHaveBeenCalledWith('已復原「A」'))
  })

  it('復原失敗（例如期間被別人修改）時顯示錯誤，不靜默覆蓋', async () => {
    const { wrapper } = setup()
    repoMock.softDelete.mockResolvedValue({ id: 'a', version: 3 })
    repoMock.undelete.mockRejectedValue(new RepoError('version_conflict', '衝突'))
    const { result } = renderHook(() => useSoftDeleteWithUndo('itinerary_items'), { wrapper })
    await act(async () => {
      await result.current({ id: 'a', version: 2 }, 'A')
    })
    const onUndo = notifyMock.undo.mock.calls[0]?.[1] as () => void
    onUndo()
    await vi.waitFor(() => expect(notifyMock.error).toHaveBeenCalled())
    expect(notifyMock.error.mock.calls[0]?.[1]).toBe('復原失敗')
  })

  it('刪除時版本衝突：不顯示復原、顯示錯誤並重新讀取', async () => {
    const { qc, wrapper } = setup()
    const invalidate = vi.spyOn(qc, 'invalidateQueries')
    repoMock.softDelete.mockRejectedValue(new RepoError('version_conflict', '衝突'))
    const { result } = renderHook(() => useSoftDeleteWithUndo('itinerary_items'), { wrapper })
    let ok = true
    await act(async () => {
      ok = await result.current({ id: 'a', version: 2 }, 'A')
    })
    expect(ok).toBe(false)
    expect(notifyMock.undo).not.toHaveBeenCalled()
    expect(notifyMock.error).toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.table('itinerary_items') })
  })
})

describe('useReorder', () => {
  const items = [
    { id: 'a', version: 2, sort_order: 1 },
    { id: 'b', version: 1, sort_order: 2 },
  ]

  it('成功時把新的 sort_order 與 version 套用到快取', async () => {
    const { qc, key, wrapper } = setup()
    repoMock.reorder.mockResolvedValue([{ id: 'b', version: 2, sort_order: 0, title: 'B' }])
    const { result } = renderHook(() => useReorder('itinerary_items'), { wrapper })
    await act(async () => {
      expect(await result.current(items, 1, 0)).toBe(true)
    })
    expect(repoMock.reorder).toHaveBeenCalledWith('itinerary_items', items, 1, 0)
    const rows = qc.getQueryData(key) as { id: string; version: number; sort_order: number }[]
    expect(rows.find((r) => r.id === 'b')).toMatchObject({ version: 2, sort_order: 0 })
  })

  it('中途版本衝突：重新讀取整個清單並提示', async () => {
    const { qc, wrapper } = setup()
    const refetch = vi.spyOn(qc, 'refetchQueries').mockResolvedValue()
    repoMock.reorder.mockRejectedValue(new RepoError('version_conflict', '衝突'))
    const { result } = renderHook(() => useReorder('itinerary_items'), { wrapper })
    await act(async () => {
      expect(await result.current(items, 1, 0)).toBe(false)
    })
    expect(refetch).toHaveBeenCalledWith({ queryKey: queryKeys.table('itinerary_items') })
    expect(String(notifyMock.error.mock.calls[0]?.[1])).toContain('重新載入清單')
  })
})

describe('useDuplicateRow', () => {
  it('複製時傳入下一筆的 sort_order', async () => {
    const { wrapper } = setup()
    repoMock.duplicate.mockResolvedValue({ id: 'c' })
    const { result } = renderHook(() => useDuplicateRow('itinerary_items'), { wrapper })
    const row = { id: 'a' } as never
    await act(async () => {
      await result.current(row, 2)
    })
    expect(repoMock.duplicate).toHaveBeenCalledWith('itinerary_items', row, { nextSortOrder: 2 })
    expect(notifyMock.success).toHaveBeenCalledWith('已複製')
  })
})
