import { Check } from 'lucide-react'
import { STATUS_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { STATUS_STYLES } from './status'

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status],
        className,
      )}
    >
      {status === 'done' && <Check className="size-3" aria-hidden />}
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}
