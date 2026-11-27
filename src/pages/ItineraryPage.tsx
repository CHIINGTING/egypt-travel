import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { QueryState } from '@/components/QueryState'
import { EditBlockedHint } from '@/components/entity/EditBlockedHint'
import { DayTimelineCard } from '@/components/itinerary/DayTimelineCard'
import { useItineraryActions } from '@/components/itinerary/use-itinerary-actions'
import { useTripData } from '@/components/itinerary/use-trip-data'
import { useCanEdit } from '@/hooks/use-can-edit'

/** 行程頁：18 天時間軸（Phase 3）。?day=N 會捲到第 N 天 */
export function ItineraryPage() {
  const { data, pending } = useTripData()
  const { canEdit } = useCanEdit()
  const { actions, dialogs } = useItineraryActions(data)
  const [params] = useSearchParams()
  const focusDay = Number(params.get('day')) || null
  const ready = data !== undefined

  useEffect(() => {
    if (!ready || !focusDay) return
    document.getElementById(`day-${focusDay}`)?.scrollIntoView({ block: 'start' })
  }, [ready, focusDay])

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">行程</h1>
      <EditBlockedHint />
      {!data && pending ? (
        <QueryState query={pending}>{() => null}</QueryState>
      ) : data && data.days.length === 0 ? (
        <p className="text-muted-foreground">還沒有行程資料。</p>
      ) : data ? (
        <>
          <ol className="space-y-4">
            {data.days.map((day) => (
              <li key={day.id}>
                <DayTimelineCard
                  day={day}
                  data={data}
                  canEdit={canEdit}
                  actions={actions}
                  highlighted={focusDay === day.day_number}
                />
              </li>
            ))}
          </ol>
          {data.unscheduled.length > 0 && (
            <section aria-labelledby="unscheduled-heading" className="space-y-2">
              <h2 id="unscheduled-heading" className="text-lg font-semibold">
                尚未排入某天的項目
              </h2>
              <ul className="divide-y rounded-lg border bg-card">
                {data.unscheduled.map((item) => (
                  <li key={item.id} className="flex min-h-11 items-center gap-2 px-3 py-2">
                    <span className="min-w-0 flex-1 break-words">{item.title}</span>
                    {canEdit && (
                      <button
                        type="button"
                        className="min-h-11 rounded-md px-3 text-sm underline"
                        onClick={() => actions.editItem(item)}
                      >
                        編輯
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : null}
      {dialogs}
    </div>
  )
}
