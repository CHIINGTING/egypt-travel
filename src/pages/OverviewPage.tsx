import { Link } from 'react-router'
import { QueryState } from '@/components/QueryState'
import { useTableList } from '@/data/queries'
import { dayLabel, daysInclusive, formatDay, formatFullDate } from '@/lib/date'

export function OverviewPage() {
  const trips = useTableList('trips')
  const days = useTableList('days')

  return (
    <div className="space-y-6">
      <QueryState query={trips}>
        {(rows) => {
          const trip = rows[0]
          if (!trip) return <p className="text-muted-foreground">還沒有旅程資料。</p>
          const total = daysInclusive(trip.start_date, trip.end_date)
          return (
            <header className="space-y-3">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{trip.title}</h1>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted-foreground">日期</dt>
                <dd>
                  {formatFullDate(trip.start_date)} – {formatFullDate(trip.end_date)}
                  {total != null && `，共 ${total} 天`}
                </dd>
                <dt className="text-muted-foreground">目的地</dt>
                <dd>{trip.destination ?? '待定'}</dd>
                <dt className="text-muted-foreground">出發</dt>
                <dd>
                  {trip.departure_place ?? '待定'}
                  {trip.departure_local_time && ` ${trip.departure_local_time.slice(0, 5)}`}
                </dd>
                <dt className="text-muted-foreground">旅伴人數</dt>
                <dd>{trip.travelers_count ?? '待定'}</dd>
              </dl>
            </header>
          )
        }}
      </QueryState>

      <section aria-labelledby="days-heading" className="space-y-2">
        <h2 id="days-heading" className="text-lg font-semibold">
          每日行程
        </h2>
        <QueryState query={days}>
          {(rows) => (
            <ol className="divide-y rounded-lg border bg-card">
              {[...rows]
                .sort((a, b) => a.day_number - b.day_number)
                .map((d) => (
                  <li key={d.id}>
                    <Link
                      to="/itinerary"
                      className="flex min-h-11 items-baseline gap-3 px-4 py-2.5 hover:bg-accent"
                    >
                      <span className="w-9 shrink-0 font-mono text-sm font-semibold">
                        {dayLabel(d.day_number)}
                      </span>
                      <span className="w-20 shrink-0 text-sm text-muted-foreground">
                        {formatDay(d.date)}
                      </span>
                      <span className="min-w-0 text-sm break-words">
                        {d.title ?? d.location_label ?? '待定'}
                      </span>
                    </Link>
                  </li>
                ))}
            </ol>
          )}
        </QueryState>
      </section>
    </div>
  )
}
