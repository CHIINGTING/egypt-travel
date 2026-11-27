import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { conflictRows, type ConflictRow } from './conflict'

export interface ConflictDialogProps {
  open: boolean
  /** 你送出的變更（只有你修改的欄位） */
  mine: Record<string, unknown>
  /** 資料庫中的最新內容 */
  latest: Record<string, unknown>
  /** 欄位的中文名稱 */
  labels?: Record<string, string>
  /** 值的顯示方式（例如把 region_id 顯示成區域名稱） */
  format?: (key: string, value: unknown) => string
  busy?: boolean
  onDiscard: () => void
  onOverwrite: () => void
}

/**
 * 版本衝突（REQUIREMENTS FR-4）：並排比較「你的內容」與「最新內容」，
 * 由使用者選擇「放棄我的修改」或「以我的內容覆蓋」。關閉對話框視同放棄。
 */
export function ConflictDialog({
  open,
  mine,
  latest,
  labels,
  format,
  busy,
  onDiscard,
  onOverwrite,
}: ConflictDialogProps) {
  const rows = conflictRows(mine, latest, labels, format)
  const version = typeof latest.version === 'number' ? latest.version : null

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onDiscard()}>
      <DialogContent
        className="flex max-h-[90svh] flex-col gap-3 sm:max-w-2xl"
        showCloseButton={false}
      >
        <DialogHeader>
          <DialogTitle>這筆資料剛被別人修改</DialogTitle>
          <DialogDescription>
            你開始編輯之後，有人儲存了新的內容{version != null && `（目前是第 ${version} 版）`}
            。請比較後選擇要保留哪一個。覆蓋後仍可從歷史紀錄還原。
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <table className="w-full table-fixed border-collapse text-sm">
            <thead>
              <tr className="text-left text-muted-foreground">
                <th className="w-1/4 border-b py-2 pr-2 font-medium">欄位</th>
                <th className="border-b px-2 py-2 font-medium">你的內容</th>
                <th className="border-b py-2 pl-2 font-medium">最新內容</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r: ConflictRow) => (
                <tr key={r.key} className={cn(r.differs && 'bg-amber-50 dark:bg-amber-950/40')}>
                  <th scope="row" className="border-b py-2 pr-2 text-left align-top font-medium">
                    {r.label}
                  </th>
                  <td className="border-b px-2 py-2 align-top break-words whitespace-pre-wrap">
                    {r.mine}
                  </td>
                  <td className="border-b py-2 pl-2 align-top break-words whitespace-pre-wrap">
                    {r.latest}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" className="min-h-11" disabled={busy} onClick={onDiscard}>
            放棄我的修改
          </Button>
          <Button className="min-h-11" disabled={busy} onClick={onOverwrite}>
            {busy ? '儲存中…' : '以我的內容覆蓋'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
