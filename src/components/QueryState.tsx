import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describeError } from '@/data/errors'

/** 讀取中／錯誤／離線且沒有快取 的共用顯示；有資料時呈現 children(data) */
export function QueryState<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
}) {
  if (query.data !== undefined) {
    return (
      <>
        {query.isError && (
          <p className="mb-3 text-sm text-destructive">
            {describeError(query.error)}（顯示的是先前的資料）
          </p>
        )}
        {children(query.data)}
      </>
    )
  }
  if (query.isError) {
    return (
      <p className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive">
        {describeError(query.error)}
      </p>
    )
  }
  if (query.fetchStatus === 'paused') {
    return (
      <p className="rounded-lg border p-4 text-sm text-muted-foreground">
        目前離線，這台裝置還沒有這份資料的快取。連上網路後會自動載入。
      </p>
    )
  }
  return (
    <p className="p-4 text-sm text-muted-foreground" role="status">
      載入中…
    </p>
  )
}
