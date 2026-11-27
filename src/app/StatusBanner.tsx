import { useQueryClient } from '@tanstack/react-query'
import { CloudOff, Lock, TriangleAlert } from 'lucide-react'
import { useCanEdit } from '@/hooks/use-can-edit'
import { formatSyncTime } from '@/lib/date'

/** 全站提示列：離線、唯讀、未設定資料庫 */
export function StatusBanner() {
  const { reason } = useCanEdit()
  const queryClient = useQueryClient()

  if (reason === 'offline') {
    const lastSync = Math.max(
      0,
      ...queryClient
        .getQueryCache()
        .getAll()
        .map((q) => q.state.dataUpdatedAt),
    )
    return (
      <Banner icon={<CloudOff className="size-5 shrink-0" aria-hidden />} tone="warning">
        離線中，資料可能不是最新（最後同步：{formatSyncTime(lastSync)}）。離線時無法編輯。
      </Banner>
    )
  }
  if (reason === 'read_only') {
    return (
      <Banner icon={<Lock className="size-5 shrink-0" aria-hidden />} tone="warning">
        目前暫停編輯，仍可查看所有資料。
      </Banner>
    )
  }
  if (reason === 'not_configured') {
    return (
      <Banner icon={<TriangleAlert className="size-5 shrink-0" aria-hidden />} tone="error">
        尚未設定資料庫連線（VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY），資料功能停用。
      </Banner>
    )
  }
  return null
}

function Banner({
  icon,
  tone,
  children,
}: {
  icon: React.ReactNode
  tone: 'warning' | 'error'
  children: React.ReactNode
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={
        'sticky top-0 z-30 flex items-start gap-2 border-b px-4 py-3 text-sm ' +
        (tone === 'error'
          ? 'border-destructive/40 bg-destructive/10 text-destructive'
          : 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100')
      }
    >
      {icon}
      <p className="leading-snug">{children}</p>
    </div>
  )
}
