// @vitest-environment jsdom
import '@/test/dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RepoError } from '@/data/errors'
import { conflictRows, displayValue } from './conflict'
import { ConflictDialog } from './ConflictDialog'
import { useVersionedSave, type SaveResult } from './use-versioned-save'

const update = vi.fn()
vi.mock('@/data/repo', () => ({ repo: { update: (...a: unknown[]) => update(...a) } }))
vi.mock('@/lib/notify', () => ({
  notify: { success: vi.fn(), info: vi.fn(), error: vi.fn(), undo: vi.fn() },
}))

const ID = '8f8cd4bc-1d0a-4a43-9c67-0f2b5a3c2e11'
const latestRow = { id: ID, version: 5, title: '別人改的標題', notes: '別人的備註' }

describe('conflictRows', () => {
  it('只列出你修改的欄位，並標示差異', () => {
    const rows = conflictRows({ title: '我的標題', notes: '別人的備註' }, latestRow, {
      title: '標題',
      notes: '備註',
    })
    expect(rows).toEqual([
      { key: 'title', label: '標題', mine: '我的標題', latest: '別人改的標題', differs: true },
      { key: 'notes', label: '備註', mine: '別人的備註', latest: '別人的備註', differs: false },
    ])
  })

  it('displayValue', () => {
    expect(displayValue(null)).toBe('（空白）')
    expect(displayValue(['a', 'b'])).toBe('a、b')
    expect(displayValue(true)).toBe('是')
  })
})

describe('ConflictDialog', () => {
  it('並排顯示你的內容與最新內容，按鈕觸發對應的動作', () => {
    const onDiscard = vi.fn()
    const onOverwrite = vi.fn()
    render(
      <ConflictDialog
        open
        mine={{ title: '我的標題' }}
        latest={latestRow}
        labels={{ title: '標題' }}
        onDiscard={onDiscard}
        onOverwrite={onOverwrite}
      />,
    )
    expect(screen.getByText('這筆資料剛被別人修改')).toBeTruthy()
    expect(screen.getByText(/第 5 版/)).toBeTruthy()
    expect(screen.getByText('我的標題')).toBeTruthy()
    expect(screen.getByText('別人改的標題')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '以我的內容覆蓋' }))
    expect(onOverwrite).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: '放棄我的修改' }))
    expect(onDiscard).toHaveBeenCalledTimes(1)
  })
})

// ---------------------------------------------------------------------------
// useVersionedSave：衝突 → 對話框 → 覆蓋（以最新 version 重送）或放棄
// ---------------------------------------------------------------------------
function Harness({ onResult }: { onResult: (r: SaveResult<'days'> | Error) => void }) {
  const { save, conflictDialog } = useVersionedSave('days', { labels: { title: '標題' } })
  const [started, setStarted] = useState(false)
  return (
    <>
      <button
        disabled={started}
        onClick={() => {
          setStarted(true)
          save(ID, { title: '我的標題' }, 3).then(onResult, onResult)
        }}
      >
        儲存
      </button>
      {conflictDialog}
    </>
  )
}

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>
}

describe('useVersionedSave', () => {
  beforeEach(() => update.mockReset())

  it('成功時直接回傳，update 帶開始編輯時的 version', async () => {
    update.mockResolvedValueOnce({ ...latestRow, version: 4, title: '我的標題' })
    const onResult = vi.fn()
    render(<Harness onResult={onResult} />, { wrapper })
    fireEvent.click(screen.getByText('儲存'))
    await waitFor(() => expect(onResult).toHaveBeenCalled())
    expect(update).toHaveBeenCalledWith('days', ID, { title: '我的標題' }, 3)
    expect(onResult.mock.calls[0]?.[0]).toMatchObject({ status: 'saved' })
  })

  it('衝突 → 以我的內容覆蓋：用最新的 version 重新送出同樣的變更', async () => {
    update
      .mockRejectedValueOnce(new RepoError('version_conflict', '衝突', { latest: latestRow }))
      .mockResolvedValueOnce({ ...latestRow, version: 6, title: '我的標題' })
    const onResult = vi.fn()
    render(<Harness onResult={onResult} />, { wrapper })
    fireEvent.click(screen.getByText('儲存'))
    const overwrite = await screen.findByRole('button', { name: '以我的內容覆蓋' })
    expect(onResult).not.toHaveBeenCalled()
    await act(async () => fireEvent.click(overwrite))
    await waitFor(() => expect(onResult).toHaveBeenCalled())
    expect(update.mock.calls).toEqual([
      ['days', ID, { title: '我的標題' }, 3],
      ['days', ID, { title: '我的標題' }, 5],
    ])
    expect(onResult.mock.calls[0]?.[0]).toMatchObject({ status: 'saved', row: { version: 6 } })
    expect(screen.queryByText('這筆資料剛被別人修改')).toBeNull()
  })

  it('衝突 → 放棄我的修改：不再送出，回傳最新內容', async () => {
    update.mockRejectedValueOnce(new RepoError('version_conflict', '衝突', { latest: latestRow }))
    const onResult = vi.fn()
    render(<Harness onResult={onResult} />, { wrapper })
    fireEvent.click(screen.getByText('儲存'))
    fireEvent.click(await screen.findByRole('button', { name: '放棄我的修改' }))
    await waitFor(() => expect(onResult).toHaveBeenCalled())
    expect(update).toHaveBeenCalledTimes(1)
    expect(onResult.mock.calls[0]?.[0]).toEqual({ status: 'discarded', latest: latestRow })
  })

  it('覆蓋時再次衝突會再顯示一次對話框（不會靜默覆蓋）', async () => {
    const newer = { ...latestRow, version: 7, title: '第三個人改的' }
    update
      .mockRejectedValueOnce(new RepoError('version_conflict', '衝突', { latest: latestRow }))
      .mockRejectedValueOnce(new RepoError('version_conflict', '衝突', { latest: newer }))
      .mockResolvedValueOnce({ ...newer, version: 8, title: '我的標題' })
    const onResult = vi.fn()
    render(<Harness onResult={onResult} />, { wrapper })
    fireEvent.click(screen.getByText('儲存'))
    const first = await screen.findByRole('button', { name: '以我的內容覆蓋' })
    await act(async () => fireEvent.click(first))
    await screen.findByText('第三個人改的')
    const second = await screen.findByRole('button', { name: '以我的內容覆蓋' })
    await act(async () => fireEvent.click(second))
    await waitFor(() => expect(onResult).toHaveBeenCalled())
    expect(update.mock.calls.map((c) => c[3])).toEqual([3, 5, 7])
  })

  it('同一個 hook 先後出現兩筆衝突：前一筆視為放棄，不會永遠等待', async () => {
    const ID2 = '1b2c3d4e-5f60-4718-8a9b-0c1d2e3f4a5b'
    const latest2 = { ...latestRow, id: ID2, version: 9, title: '另一筆最新' }
    update
      .mockRejectedValueOnce(new RepoError('version_conflict', '衝突', { latest: latestRow }))
      .mockRejectedValueOnce(new RepoError('version_conflict', '衝突', { latest: latest2 }))
    const first = vi.fn()
    const second = vi.fn()
    function Two() {
      const { save, conflictDialog } = useVersionedSave('days', { labels: { title: '標題' } })
      return (
        <>
          <button onClick={() => void save(ID, { title: 'A' }, 3).then(first)}>存一</button>
          <button onClick={() => void save(ID2, { title: 'B' }, 8).then(second)}>存二</button>
          {conflictDialog}
        </>
      )
    }
    render(<Two />, { wrapper })
    fireEvent.click(screen.getByText('存一'))
    await screen.findByRole('button', { name: '放棄我的修改' })
    fireEvent.click(screen.getByText('存二'))
    await waitFor(() => expect(first).toHaveBeenCalled())
    expect(first.mock.calls[0]?.[0]).toEqual({ status: 'discarded', latest: latestRow })
    await screen.findByText('另一筆最新')
    fireEvent.click(screen.getByRole('button', { name: '放棄我的修改' }))
    await waitFor(() => expect(second).toHaveBeenCalled())
    expect(second.mock.calls[0]?.[0]).toEqual({ status: 'discarded', latest: latest2 })
    expect(update).toHaveBeenCalledTimes(2)
  })

  it('其他錯誤直接拋出（由呼叫端顯示 toast）', async () => {
    update.mockRejectedValueOnce(new RepoError('read_only', '網站目前暫停編輯。'))
    const onResult = vi.fn()
    render(<Harness onResult={onResult} />, { wrapper })
    fireEvent.click(screen.getByText('儲存'))
    await waitFor(() => expect(onResult).toHaveBeenCalled())
    expect(onResult.mock.calls[0]?.[0]).toMatchObject({ kind: 'read_only' })
  })
})
