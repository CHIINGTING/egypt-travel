import { useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { queryKeys } from '@/data/queries'
import { isSupabaseConfigured } from '@/data/supabase'
import { useCanEdit, type EditBlockReason } from '@/hooks/use-can-edit'
import { useOnline } from '@/hooks/use-online'

const BLOCK_REASON: Record<EditBlockReason, string> = {
  not_configured: '尚未設定資料庫連線',
  offline: '目前離線',
  read_only: '維護者已暫停編輯',
  checking: '正在確認網站狀態',
}

const UPCOMING = [
  '交通',
  '住宿',
  '景點',
  '活動',
  '餐廳',
  '業者',
  '價格比較',
  '旅行必備',
  '待辦清單',
  '來源／文件',
  '紀錄',
  '垃圾桶',
]

export function MorePage() {
  const online = useOnline()
  const { canEdit, reason } = useCanEdit()
  const queryClient = useQueryClient()

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">更多</h1>

      <section aria-labelledby="status-heading" className="space-y-2">
        <h2 id="status-heading" className="text-lg font-semibold">
          網站狀態
        </h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border bg-card p-4 text-sm">
          <dt className="text-muted-foreground">資料庫連線</dt>
          <dd>{isSupabaseConfigured ? '已設定' : '尚未設定'}</dd>
          <dt className="text-muted-foreground">網路</dt>
          <dd>{online ? '線上' : '離線'}</dd>
          <dt className="text-muted-foreground">編輯</dt>
          <dd>{canEdit ? '可以編輯' : `暫停（${reason ? BLOCK_REASON[reason] : ''}）`}</dd>
        </dl>
        <Button
          variant="outline"
          className="min-h-11 w-full sm:w-auto"
          disabled={!online || !isSupabaseConfigured}
          onClick={() => void queryClient.invalidateQueries({ queryKey: queryKeys.all })}
        >
          <RefreshCw aria-hidden />
          重新載入資料
        </Button>
      </section>

      <section aria-labelledby="upcoming-heading" className="space-y-2">
        <h2 id="upcoming-heading" className="text-lg font-semibold">
          即將開放
        </h2>
        <ul className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          {UPCOMING.map((name) => (
            <li key={name} className="rounded-full border px-3 py-1">
              {name}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
