// 訂閱 public schema 所有資料表的 postgres_changes，收到事件就 invalidate 對應的 query。
// 斷線重連後 invalidate 全部（期間可能漏掉事件）。斷線時重新整理即可取得最新資料。
import type { SupabaseClient } from '@supabase/supabase-js'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { queryKeys } from './queries'
import { supabase } from './supabase'

export type RealtimeClient = Pick<SupabaseClient, 'channel' | 'removeChannel'>

export function subscribeToChanges(
  client: RealtimeClient,
  queryClient: QueryClient,
  onStatus?: (status: string) => void,
): () => void {
  let subscribedBefore = false
  const channel = client
    .channel('db-changes')
    .on('postgres_changes', { event: '*', schema: 'public' }, (payload) => {
      const table = payload.table as Parameters<typeof queryKeys.table>[0]
      void queryClient.invalidateQueries({ queryKey: queryKeys.table(table) })
    })
    .subscribe((status) => {
      onStatus?.(status)
      if (status !== 'SUBSCRIBED') return
      if (subscribedBefore) void queryClient.invalidateQueries({ queryKey: queryKeys.all })
      subscribedBefore = true
    })
  return () => {
    void client.removeChannel(channel)
  }
}

/** 在 App 層啟用即時同步（沒有設定 Supabase 時不做任何事） */
export function useRealtimeSync() {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (!supabase) return
    return subscribeToChanges(supabase, queryClient)
  }, [queryClient])
}
