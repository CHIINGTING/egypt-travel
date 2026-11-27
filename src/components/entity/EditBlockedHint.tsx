import { Lock } from 'lucide-react'
import { useCanEdit } from '@/hooks/use-can-edit'
import { EDIT_BLOCK_MESSAGES } from './status'

/** 不能編輯時說明原因（可以編輯時不顯示任何東西） */
export function EditBlockedHint({ className }: { className?: string }) {
  const { canEdit, reason } = useCanEdit()
  if (canEdit || !reason) return null
  return (
    <p
      className={
        'flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground ' +
        (className ?? '')
      }
    >
      <Lock className="size-4 shrink-0" aria-hidden />
      {EDIT_BLOCK_MESSAGES[reason]}
    </p>
  )
}
