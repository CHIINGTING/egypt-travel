import { QueryState } from '@/components/QueryState'
import { useTableList } from '@/data/queries'
import { VISIT_STATUS_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'

// Phase 2：只列出區域。各區域的景點、住宿、交通…分頁在 Phase 4。
export function RegionsPage() {
  const regions = useTableList('regions')

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">區域</h1>
      <QueryState query={regions}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="text-muted-foreground">還沒有區域資料。</p>
          ) : (
            <ul className="divide-y rounded-lg border bg-card">
              {rows.map((r) => (
                <li key={r.id} className="flex min-h-11 items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium break-words">{r.name_zh ?? r.name_en ?? r.code}</p>
                    {r.name_zh && r.name_en && (
                      <p className="text-sm text-muted-foreground break-words">{r.name_en}</p>
                    )}
                  </div>
                  {r.visit_status && r.visit_status !== 'planned' && (
                    <span
                      className={cn(
                        'shrink-0 rounded-full border px-2 py-0.5 text-xs',
                        r.visit_status === 'reference_only'
                          ? 'border-muted-foreground/40 text-muted-foreground'
                          : 'border-amber-400 text-amber-700 dark:text-amber-300',
                      )}
                    >
                      {VISIT_STATUS_LABELS[r.visit_status]}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </div>
  )
}
