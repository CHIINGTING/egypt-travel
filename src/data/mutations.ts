// 寫入用的 hooks。資料一律經過 repo（帶 expectedVersion），成功後更新快取並 invalidate。
// 版本衝突的比較畫面在 src/components/entity/use-versioned-save.tsx。
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import type { Insert, Row, TableName } from '@/schema'
import { notify } from '@/lib/notify'
import { isRepoError } from './errors'
import { queryKeys } from './queries'
import { repo, type SortableRow } from './repo'

type AnyRow = { id: string }

/** 把寫入後回傳的列套用到快取中所有這張表的清單（讓畫面立即顯示新的內容與 version） */
export function applyRowsToCache(
  queryClient: QueryClient,
  table: TableName,
  rows: readonly AnyRow[],
  opts: { remove?: boolean } = {},
) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  queryClient.setQueriesData<unknown>({ queryKey: queryKeys.table(table) }, (old: unknown) => {
    if (!Array.isArray(old)) return old
    const list = old as AnyRow[]
    if (opts.remove) return list.filter((r) => !byId.has(r.id))
    return list.map((r) => byId.get(r.id) ?? r)
  })
}

export function useInvalidateTable() {
  const queryClient = useQueryClient()
  return useCallback(
    (table: TableName) => queryClient.invalidateQueries({ queryKey: queryKeys.table(table) }),
    [queryClient],
  )
}

/** 新增 */
export function useInsertRow<T extends TableName>(table: T) {
  const invalidate = useInvalidateTable()
  return useCallback(
    async (values: Insert<T>): Promise<Row<T>> => {
      try {
        return await repo.insert(table, values)
      } finally {
        void invalidate(table)
      }
    },
    [table, invalidate],
  )
}

/** 複製成新的一筆，排在原資料之後 */
export function useDuplicateRow<T extends TableName>(table: T) {
  const invalidate = useInvalidateTable()
  return useCallback(
    async (row: Row<T>, nextSortOrder: number | null): Promise<Row<T> | null> => {
      try {
        const copy = await repo.duplicate(table, row, { nextSortOrder })
        notify.success('已複製')
        return copy
      } catch (e) {
        notify.error(e, '複製失敗')
        return null
      } finally {
        void invalidate(table)
      }
    },
    [table, invalidate],
  )
}

/**
 * 刪除（Soft Delete）＋ 5 秒「復原」。
 * 復原時使用刪除後回傳的 version，若期間被別人修改會顯示錯誤，不會靜默覆蓋。
 */
export function useSoftDeleteWithUndo(table: TableName) {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateTable()
  return useCallback(
    async (row: { id: string; version: number }, label: string): Promise<boolean> => {
      let deleted: { id: string; version: number }
      try {
        deleted = await repo.softDelete(table, row.id, row.version)
      } catch (e) {
        void invalidate(table)
        if (isRepoError(e) && e.kind === 'version_conflict') {
          notify.error(e, '刪除失敗，已重新載入最新內容')
        } else {
          notify.error(e, '刪除失敗')
        }
        return false
      }
      applyRowsToCache(queryClient, table, [deleted], { remove: true })
      void invalidate(table)
      notify.undo(`已刪除「${label}」`, () => {
        repo
          .undelete(table, deleted.id, deleted.version)
          .then(() => notify.success(`已復原「${label}」`))
          .catch((e: unknown) => notify.error(e, '復原失敗'))
          .finally(() => void invalidate(table))
      })
      return true
    },
    [table, queryClient, invalidate],
  )
}

/**
 * 拖曳排序。成功時把新的 sort_order / version 套用到快取。
 * 失敗（包含重新編號途中發生版本衝突）時重新讀取整個清單，讓畫面與資料庫一致。
 */
export function useReorder(table: TableName) {
  const queryClient = useQueryClient()
  const invalidate = useInvalidateTable()
  return useCallback(
    async (items: readonly SortableRow[], from: number, to: number): Promise<boolean> => {
      try {
        const updated = await repo.reorder(table, items, from, to)
        applyRowsToCache(queryClient, table, updated)
        return true
      } catch (e) {
        if (isRepoError(e) && e.kind === 'version_conflict') {
          notify.error(e, '排序時資料剛被別人修改，已重新載入清單，請再試一次')
        } else {
          notify.error(e, '排序失敗，已重新載入清單')
        }
        await queryClient.refetchQueries({ queryKey: queryKeys.table(table) })
        return false
      } finally {
        void invalidate(table)
      }
    },
    [table, queryClient, invalidate],
  )
}
