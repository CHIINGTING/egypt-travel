import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Pencil, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { QueryState } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { EditBlockedHint } from '@/components/entity/EditBlockedHint'
import { StatusBadge } from '@/components/entity/StatusBadge'
import { RegionChips } from '@/components/itinerary/RegionChips'
import { useItineraryActions } from '@/components/itinerary/use-itinerary-actions'
import { regionName, useTripData, type TripData } from '@/components/itinerary/use-trip-data'
import { MapLegend, MapPanel } from '@/components/map/MapPanel'
import {
  buildMapModel,
  dayIdsForRegion,
  highlightFor,
  type MapSelection,
} from '@/components/map/map-model'
import { useCanEdit } from '@/hooks/use-can-edit'
import { dayLabel, daysInclusive, formatDay, formatFullDate } from '@/lib/date'
import { NIGHT_PLAN_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'

/** 首頁：埃及地圖 ＋ 18 天行程清單。點某天 → 地圖飛到該天；點地圖標記 → 清單篩選該區域的天 */
export function HomePage() {
  const { data, pending } = useTripData()
  const { actions, dialogs } = useItineraryActions(data)
  const { canEdit } = useCanEdit()

  return (
    <div className="space-y-4">
      {!data && pending ? (
        <QueryState query={pending}>{() => null}</QueryState>
      ) : data ? (
        <>
          <TripHeader data={data} />
          <EditBlockedHint />
          <MapAndDays
            data={data}
            canEdit={canEdit}
            onEditDay={(dayId) => {
              const day = data.days.find((d) => d.id === dayId)
              if (day) actions.editDay(day)
            }}
          />
        </>
      ) : null}
      {dialogs}
    </div>
  )
}

function TripHeader({ data }: { data: TripData }) {
  const trip = data.trip
  if (!trip) return <p className="text-muted-foreground">還沒有旅程資料。</p>
  const total = daysInclusive(trip.start_date, trip.end_date)
  return (
    <header className="space-y-1">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{trip.title}</h1>
      <p className="text-sm text-muted-foreground">
        {formatFullDate(trip.start_date)} – {formatFullDate(trip.end_date)}
        {total != null && `，共 ${total} 天`}
        {' · '}
        {trip.departure_place ?? '出發地待定'}
        {trip.departure_local_time && ` ${trip.departure_local_time.slice(0, 5)} 出發`}
        {' · '}旅伴 {trip.travelers_count ?? '待定'} 人
      </p>
    </header>
  )
}

function MapAndDays({
  data,
  canEdit,
  onEditDay,
}: {
  data: TripData
  canEdit: boolean
  onEditDay: (dayId: string) => void
}) {
  const [selection, setSelection] = useState<MapSelection>(null)
  const [collapsed, setCollapsed] = useState(false)
  const model = useMemo(() => buildMapModel(data), [data])
  const highlight = useMemo(() => highlightFor(data, model, selection), [data, model, selection])
  const regionFilter = selection?.kind === 'region' ? selection.regionId : null
  const visibleDayIds = regionFilter ? new Set(dayIdsForRegion(data, regionFilter)) : null
  const geoByDay = new Map(data.geography.days.map((g) => [g.dayId, g]))

  function selectRegion(regionId: string) {
    setSelection((cur) =>
      cur?.kind === 'region' && cur.regionId === regionId ? null : { kind: 'region', regionId },
    )
    document.getElementById('day-list')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
      {/* 手機：地圖固定在上方（可收合），清單在下方捲動；桌機：地圖在左側固定 */}
      <section
        aria-label="行程地圖"
        className="sticky top-0 z-20 -mx-4 space-y-1 bg-background px-4 pt-1 pb-2 md:-mx-8 md:px-8 lg:top-4 lg:mx-0 lg:px-0"
      >
        {!collapsed && (
          <MapPanel
            className="h-[38svh] min-h-56 lg:h-[calc(100svh-12rem)]"
            regions={model.regions}
            legs={model.legs}
            highlightRegionIds={highlight.regionIds}
            highlightLegKeys={highlight.legKeys}
            focus={highlight.focus}
            onSelectRegion={selectRegion}
          />
        )}
        <div className="flex items-start gap-2">
          {!collapsed && <MapLegend className="flex-1 pt-1" />}
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto min-h-11 shrink-0 lg:hidden"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <ChevronsUpDown aria-hidden /> : <ChevronsDownUp aria-hidden />}
            {collapsed ? '顯示地圖' : '收合地圖'}
          </Button>
        </div>
      </section>

      <section id="day-list" aria-labelledby="days-heading" className="scroll-mt-4 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="days-heading" className="text-lg font-semibold">
            每日行程
          </h2>
          {regionFilter && (
            <Button
              variant="secondary"
              size="sm"
              className="min-h-11"
              onClick={() => setSelection(null)}
            >
              只顯示「{regionName(data.regionsById.get(regionFilter))}」的{' '}
              {visibleDayIds?.size ?? 0} 天
              <X aria-hidden />
              <span className="sr-only">，顯示全部</span>
            </Button>
          )}
        </div>
        {regionFilter && visibleDayIds?.size === 0 && (
          <p className="rounded-lg border p-4 text-sm text-muted-foreground">
            「{regionName(data.regionsById.get(regionFilter))}」目前沒有排入任何一天。
          </p>
        )}
        <ol className="divide-y rounded-lg border bg-card">
          {data.days
            .filter((d) => !visibleDayIds || visibleDayIds.has(d.id))
            .map((d) => {
              const geo = geoByDay.get(d.id)
              const selected = selection?.kind === 'day' && selection.dayId === d.id
              return (
                <li key={d.id} className={cn(selected && 'bg-sky-50 dark:bg-sky-950/40')}>
                  <div className="flex items-stretch">
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelection(selected ? null : { kind: 'day', dayId: d.id })}
                      className="flex min-h-11 min-w-0 flex-1 items-baseline gap-3 py-2.5 pl-3 text-left hover:bg-accent"
                    >
                      <span className="w-9 shrink-0 font-mono text-sm font-semibold">
                        {dayLabel(d.day_number)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-muted-foreground">
                          {formatDay(d.date)}
                          {d.night_plan && ` · 過夜：${NIGHT_PLAN_LABELS[d.night_plan]}`}
                        </span>
                        <span className="block text-sm font-medium break-words">
                          {d.title ?? d.location_label ?? '待定'}
                        </span>
                      </span>
                      {d.status !== 'planned' && <StatusBadge status={d.status} />}
                    </button>
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-11 shrink-0 self-center"
                        aria-label={`編輯 ${dayLabel(d.day_number)}`}
                        onClick={() => onEditDay(d.id)}
                      >
                        <Pencil className="size-4" aria-hidden />
                      </Button>
                    )}
                    <Link
                      to={`/itinerary?day=${d.day_number}`}
                      className="flex size-11 shrink-0 items-center justify-center self-center rounded-md text-muted-foreground hover:bg-accent"
                      aria-label={`${dayLabel(d.day_number)} 的完整行程`}
                    >
                      <ChevronRight className="size-5" aria-hidden />
                    </Link>
                  </div>
                  <div className="-mt-2 pr-3 pb-1 pl-15">
                    <RegionChips
                      regionIds={geo?.regionIds ?? []}
                      alternativeIds={geo?.alternativeRegionIds ?? []}
                      data={data}
                      selectedRegionId={regionFilter}
                      onSelect={selectRegion}
                    />
                  </div>
                </li>
              )
            })}
        </ol>
        {(model.missingGeo.length > 0 || model.undrawnLegs > 0) && (
          <p className="text-xs text-muted-foreground">
            {model.missingGeo.length > 0 &&
              `地圖上沒有座標的區域：${model.missingGeo.map((r) => regionName(r)).join('、')}。`}
            {model.undrawnLegs > 0 &&
              `有 ${model.undrawnLegs} 段交通的起點或終點沒有對應的區域或座標（例如往返台灣的航班），未畫出。`}
          </p>
        )}
      </section>
    </div>
  )
}
