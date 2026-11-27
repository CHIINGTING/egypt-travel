import { Copy, Ellipsis, History, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ITEM_STATUSES } from '@/schema'
import { STATUS_LABELS } from '@/lib/labels'

export interface RowActionsProps {
  /** 螢幕閱讀器用：這一列的名稱 */
  label: string
  disabled?: boolean
  onEdit?: () => void
  onDuplicate?: () => void
  onDelete?: () => void
  /** 目前狀態（有提供 onStatusChange 時顯示狀態選單，包含「已取消」） */
  status?: string
  onStatusChange?: (status: string) => void
}

/** 每一列的操作選單：編輯、複製、狀態、刪除（Undo Toast）、歷史紀錄（Phase 6） */
export function RowActions({
  label,
  disabled,
  onEdit,
  onDuplicate,
  onDelete,
  status,
  onStatusChange,
}: RowActionsProps) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-11 shrink-0"
          aria-label={`「${label}」的操作`}
        >
          <Ellipsis className="size-5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {onEdit && (
          <DropdownMenuItem className="min-h-11" disabled={disabled} onSelect={onEdit}>
            <Pencil aria-hidden />
            編輯
          </DropdownMenuItem>
        )}
        {onDuplicate && (
          <DropdownMenuItem className="min-h-11" disabled={disabled} onSelect={onDuplicate}>
            <Copy aria-hidden />
            複製
          </DropdownMenuItem>
        )}
        {status && onStatusChange && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-muted-foreground">狀態</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={status} onValueChange={onStatusChange}>
              {ITEM_STATUSES.map((s) => (
                <DropdownMenuRadioItem key={s} value={s} className="min-h-11" disabled={disabled}>
                  {STATUS_LABELS[s]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11" disabled>
          <History aria-hidden />
          歷史紀錄（即將開放）
        </DropdownMenuItem>
        {onDelete && (
          <DropdownMenuItem
            className="min-h-11"
            variant="destructive"
            disabled={disabled}
            onSelect={onDelete}
          >
            <Trash2 aria-hidden />
            刪除
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
