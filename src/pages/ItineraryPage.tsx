import { QueryState } from '@/components/QueryState'
import { useTableList } from '@/data/queries'
import { dayLabel, formatDay } from '@/lib/date'
import { NIGHT_PLAN_LABELS } from '@/lib/labels'

// Phase 2：只列出每天的地點與主辦人原文。完整時間軸（交通、活動、住宿…）在 Phase 3。
export function ItineraryPage() {
  const days = useTableList('days')

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">行程</h1>
      <QueryState query={days}>
        {(rows) =>
          rows.length === 0 ? (
            <p className="text-muted-foreground">還沒有行程資料。</p>
          ) : (
            <ol className="space-y-3">
              {[...rows]
                .sort((a, b) => a.day_number - b.day_number)
                .map((d) => (
                  <li key={d.id} className="rounded-lg border bg-card p-4">
                    <div className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
                      <span className="font-mono font-semibold text-foreground">
                        {dayLabel(d.day_number)}
                      </span>
                      <span>{formatDay(d.date)}</span>
                      <span className="ml-auto">
                        過夜：{d.night_plan ? NIGHT_PLAN_LABELS[d.night_plan] : '待定'}
                      </span>
                    </div>
                    <h2 className="mt-1 font-semibold break-words">
                      {d.title ?? d.location_label ?? '待定'}
                    </h2>
                    {d.title && d.location_label && (
                      <p className="text-sm break-words">{d.location_label}</p>
                    )}
                    {d.plan_text && (
                      <p className="mt-1 text-sm whitespace-pre-line text-muted-foreground break-words">
                        {d.plan_text}
                      </p>
                    )}
                  </li>
                ))}
            </ol>
          )
        }
      </QueryState>
    </div>
  )
}
