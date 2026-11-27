import { PLAN_ROLE_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'

/** 主方案／替代方案／參考。主方案預設不顯示（showPrimary 時才顯示） */
export function PlanRoleBadge({
  role,
  showPrimary = false,
  className,
}: {
  role: string
  showPrimary?: boolean
  className?: string
}) {
  if (role === 'primary' && !showPrimary) return null
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs whitespace-nowrap',
        role === 'primary' && 'border-sky-300 text-sky-800 dark:text-sky-200',
        role === 'alternative' &&
          'border-dashed border-violet-400 text-violet-700 dark:text-violet-300',
        role === 'reference' && 'border-dashed border-zinc-400 text-zinc-600 dark:text-zinc-300',
        className,
      )}
    >
      {PLAN_ROLE_LABELS[role] ?? role}
    </span>
  )
}
