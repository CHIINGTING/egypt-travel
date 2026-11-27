import { STATUS_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { nextStatus } from './status'
import { StatusBadge } from './StatusBadge'

/** 點一下切換狀態（REQUIREMENTS FR-2）。cancelled 從 RowActions 選單或表單選擇 */
export function StatusToggle({
  status,
  disabled,
  onChange,
}: {
  status: string
  disabled?: boolean
  onChange: (next: string) => void
}) {
  if (disabled) return <StatusBadge status={status} />
  const next = nextStatus(status)
  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      className={cn(
        // 觸控範圍 44px，徽章本身維持小尺寸
        'inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
      )}
      aria-label={`狀態：${STATUS_LABELS[status] ?? status}。點一下改為「${STATUS_LABELS[next]}」`}
      title={`點一下改為「${STATUS_LABELS[next]}」`}
    >
      <StatusBadge status={status} />
    </button>
  )
}
