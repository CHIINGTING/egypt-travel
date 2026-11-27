// 狀態相關的常數與純函式
import type { EditBlockReason } from '@/hooks/use-can-edit'
import { STATUS_CYCLE } from '@/lib/labels'

/** item_status 的顏色（DATA_SCHEMA §2） */
export const STATUS_STYLES: Record<string, string> = {
  candidate:
    'border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  tentative:
    'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200',
  planned:
    'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-200',
  booked:
    'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200',
  done: 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-700',
  cancelled: 'border-zinc-300 bg-transparent text-zinc-500 line-through dark:border-zinc-600',
}

/** 點一下的下一個狀態：candidate → tentative → planned → booked → done → candidate；cancelled → candidate */
export function nextStatus(status: string): string {
  const i = (STATUS_CYCLE as readonly string[]).indexOf(status)
  if (i < 0) return STATUS_CYCLE[0]
  return STATUS_CYCLE[(i + 1) % STATUS_CYCLE.length] as string
}

export const EDIT_BLOCK_MESSAGES: Record<EditBlockReason, string> = {
  not_configured: '尚未設定資料庫連線，無法編輯。',
  offline: '目前離線，無法編輯（離線時只能查看）。',
  read_only: '維護者已暫停編輯，目前只能查看。',
  checking: '正在確認網站狀態，稍後即可編輯。',
}
