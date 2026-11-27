// 帶 version 的更新 ＋ 衝突處理。
// repo.update 回傳 version_conflict 時顯示 ConflictDialog：
//   放棄我的修改 → 重新讀取，結果為 { status: 'discarded' }
//   以我的內容覆蓋 → 以最新的 version 重新送出同樣的變更（可能再次衝突，會再顯示一次）
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { isRepoError } from '@/data/errors'
import { applyRowsToCache } from '@/data/mutations'
import { queryKeys } from '@/data/queries'
import { repo } from '@/data/repo'
import type { Patch, Row, TableName } from '@/schema'
import { notify } from '@/lib/notify'
import { ConflictDialog } from './ConflictDialog'

export type SaveResult<T extends TableName> =
  { status: 'saved'; row: Row<T> } | { status: 'discarded'; latest: Row<T> }

interface PendingConflict<T extends TableName> {
  id: string
  patch: Patch<T>
  latest: Row<T>
  resolve: (r: SaveResult<T>) => void
  reject: (e: unknown) => void
}

export function useVersionedSave<T extends TableName>(
  table: T,
  options: {
    labels?: Record<string, string>
    format?: (key: string, value: unknown) => string
  } = {},
): {
  save: (id: string, patch: Patch<T>, expectedVersion: number) => Promise<SaveResult<T>>
  conflictDialog: ReactNode
} {
  const queryClient = useQueryClient()
  const [conflict, setConflict] = useState<PendingConflict<T> | null>(null)
  const [busy, setBusy] = useState(false)
  // 目前顯示中的衝突，以及正在「覆蓋」重送的衝突（重送再次衝突時不能把它當成放棄）
  const shownRef = useRef<PendingConflict<T> | null>(null)
  const overwritingRef = useRef<PendingConflict<T> | null>(null)

  const save = useCallback(
    async (id: string, patch: Patch<T>, expectedVersion: number): Promise<SaveResult<T>> => {
      try {
        const row = await repo.update(table, id, patch, expectedVersion)
        applyRowsToCache(queryClient, table, [row])
        return { status: 'saved', row }
      } catch (e) {
        if (isRepoError(e) && e.kind === 'version_conflict' && e.latest) {
          const latest = e.latest as Row<T>
          return new Promise<SaveResult<T>>((resolve, reject) => {
            const next: PendingConflict<T> = { id, patch, latest, resolve, reject }
            // 同一個 hook 同時出現第二筆衝突時，前一筆視為放棄，避免呼叫端的 promise 永遠等不到結果
            const prev = shownRef.current
            if (prev && prev !== overwritingRef.current) {
              prev.resolve({ status: 'discarded', latest: prev.latest })
              notify.info('另一筆修改發生衝突，前一筆衝突的修改已放棄。')
            }
            shownRef.current = next
            setBusy(false)
            setConflict(next)
          })
        }
        throw e
      } finally {
        void queryClient.invalidateQueries({ queryKey: queryKeys.table(table) })
      }
    },
    [table, queryClient],
  )

  const conflictDialog = conflict ? (
    <ConflictDialog
      open
      mine={conflict.patch as Record<string, unknown>}
      latest={conflict.latest as Record<string, unknown>}
      labels={options.labels}
      format={options.format}
      busy={busy}
      onDiscard={() => {
        applyRowsToCache(queryClient, table, [conflict.latest as { id: string }])
        conflict.resolve({ status: 'discarded', latest: conflict.latest })
        if (shownRef.current === conflict) shownRef.current = null
        setConflict(null)
        notify.info('已放棄你的修改，畫面顯示最新內容。')
      }}
      onOverwrite={() => {
        const c = conflict
        overwritingRef.current = c
        setBusy(true)
        save(c.id, c.patch, c.latest.version as number)
          .then((r) => {
            if (shownRef.current === c) shownRef.current = null
            setConflict((cur) => (cur === c ? null : cur))
            c.resolve(r)
          })
          .catch((e: unknown) => {
            shownRef.current = null
            setConflict(null)
            c.reject(e)
          })
          .finally(() => {
            if (overwritingRef.current === c) overwritingRef.current = null
            setBusy(false)
          })
        // 再次衝突時 save 會設定新的 conflict（不同物件），不會被上面的 setConflict 清掉
      }}
    />
  ) : null

  return { save, conflictDialog }
}
