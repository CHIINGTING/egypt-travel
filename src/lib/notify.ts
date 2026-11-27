// Toast 通知（sonner）。集中在這裡，方便測試時替換。
import { toast } from 'sonner'
import { describeError } from '@/data/errors'

/** 刪除後可復原的時間（REQUIREMENTS FR-2：Toast 提供 5 秒「復原」） */
export const UNDO_DURATION_MS = 5000

export const notify = {
  success: (message: string) => toast.success(message),
  info: (message: string) => toast(message),
  /** 錯誤一律以繁體中文顯示（describeError） */
  error: (e: unknown, prefix?: string) => {
    const text = describeError(e)
    toast.error(prefix ? `${prefix}：${text}` : text)
  },
  undo: (message: string, onUndo: () => void) =>
    toast(message, {
      duration: UNDO_DURATION_MS,
      action: { label: '復原', onClick: onUndo },
    }),
}
