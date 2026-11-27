// TanStack Query 的 query key 與讀取 hooks。資料一律經過 repo（不直接呼叫 supabase）。
import { useQuery } from '@tanstack/react-query'
import type { TableName } from '@/schema'
import { repo, type ListOptions } from './repo'

/** realtime.ts 依 ['db', table] invalidate；app_settings 也用同一個前綴 */
export const queryKeys = {
  all: ['db'] as const,
  table: (table: TableName | 'app_settings') => ['db', table] as const,
  list: (table: TableName, opts: ListOptions = {}) => ['db', table, 'list', opts] as const,
  appSettings: () => ['db', 'app_settings'] as const,
}

export function useTableList<T extends TableName>(table: T, opts: ListOptions = {}) {
  return useQuery({
    queryKey: queryKeys.list(table, opts),
    queryFn: () => repo.list(table, opts),
  })
}

export function useAppSettings() {
  return useQuery({
    queryKey: queryKeys.appSettings(),
    queryFn: () => repo.getAppSettings(),
  })
}
