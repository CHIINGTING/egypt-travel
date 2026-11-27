import { BedDouble, MoonStar, Pencil, Plus, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { InlineEdit } from '@/components/entity/InlineEdit'
import { PlanRoleBadge } from '@/components/entity/PlanRoleBadge'
import { RowActions } from '@/components/entity/RowActions'
import { SortableList } from '@/components/entity/SortableList'
import { SourceBadge } from '@/components/entity/SourceBadge'
import { StatusBadge } from '@/components/entity/StatusBadge'
import { StatusToggle } from '@/components/entity/StatusToggle'
import { schemas } from '@/schema'
import { dayLabel, formatDay } from '@/lib/date'
import { ITINERARY_KIND_LABELS, NIGHT_PLAN_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { overnightText, priceSummary } from './format'
import { LinkedSummary } from './LinkedSummary'
import { RegionChips } from './RegionChips'
import type { ItineraryActions } from './use-itinerary-actions'
import type { DayRow, ItemRow, TripData } from './use-trip-data'

const notesSchema = schemas.days.fields.notes.schema.nullable()
const itemNotesSchema = schemas.itinerary_items.fields.notes.schema.nullable()

const time = (t: string | null) => (t ? t.slice(0, 5) : null)

/** 行程頁的一天：日期＋星期、地點原文、計畫原文、區域、交通與活動、住宿、替代方案、候選、備註 */
export function DayTimelineCard({
  day,
  data,
  canEdit,
  actions,
  highlighted,
}: {
  day: DayRow
  data: TripData
  canEdit: boolean
  actions: ItineraryActions
  highlighted?: boolean
}) {
  const items = data.itemsByDay.get(day.id) ?? []
  const geo = data.geography.days.find((g) => g.dayId === day.id)
  const candidates = data.candidatesByDay.get(day.id) ?? []
  const legsByItem = new Map(
    data.geography.legs.filter((l) => l.dayId === day.id).map((l) => [l.itemId, l]),
  )
  const titleById = new Map(data.items.map((i) => [i.id, i.title]))
  const lodgingItems = items.filter((i) => i.lodging_id && i.status !== 'cancelled')

  return (
    <article
      id={`day-${day.day_number}`}
      aria-labelledby={`day-${day.day_number}-title`}
      className={cn(
        'scroll-mt-20 rounded-lg border bg-card',
        highlighted && 'ring-2 ring-sky-500',
        day.status === 'cancelled' && 'opacity-70',
      )}
    >
      <header className="flex items-start gap-2 border-b p-3 sm:p-4">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <span className="font-mono font-semibold text-foreground">
              {dayLabel(day.day_number)}
            </span>
            <span>{formatDay(day.date)}</span>
          </p>
          <h2
            id={`day-${day.day_number}-title`}
            className={cn(
              'mt-0.5 text-lg font-semibold break-words',
              day.status === 'cancelled' && 'line-through',
            )}
          >
            {day.title ?? day.location_label ?? '待定'}
          </h2>
          {day.title && day.location_label && (
            <p className="text-sm break-words">{day.location_label}</p>
          )}
        </div>
        <StatusToggle
          status={day.status}
          disabled={!canEdit}
          onChange={(s) => void actions.setDayStatus(day, s)}
        />
        {canEdit && (
          <Button
            variant="outline"
            size="icon"
            className="size-11 shrink-0"
            aria-label={`編輯 ${dayLabel(day.day_number)}`}
            onClick={() => actions.editDay(day)}
          >
            <Pencil className="size-5" aria-hidden />
          </Button>
        )}
      </header>

      <div className="space-y-3 p-3 sm:p-4">
        {day.plan_text && (
          <p className="text-sm break-words whitespace-pre-line text-muted-foreground">
            {day.plan_text}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <RegionChips
            regionIds={geo?.regionIds ?? []}
            alternativeIds={geo?.alternativeRegionIds ?? []}
            data={data}
          />
          <SourceBadge
            source={day.source_id ? data.sourcesById.get(day.source_id) : null}
            pages={day.source_pages}
          />
        </div>

        {geo && geo.arrivingLegs.length > 0 && (
          <ul className="space-y-1">
            {geo.arrivingLegs.map((leg) => {
              const from = data.days.find((d) => d.id === leg.dayId)
              return (
                <li
                  key={`arrive-${leg.key}`}
                  className="flex items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm"
                >
                  <MoonStar className="size-4 shrink-0 text-violet-600" aria-hidden />
                  <span className="min-w-0 break-words">
                    跨夜交通抵達：{titleById.get(leg.itemId) ?? '交通'}
                    {from && `（${dayLabel(from.day_number)} 出發）`}
                  </span>
                </li>
              )
            })}
          </ul>
        )}

        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">這天還沒有行程項目。</p>
        ) : (
          <SortableList
            items={items}
            disabled={!canEdit}
            getLabel={(i) => i.title}
            onReorder={actions.reorderItems}
            className="divide-y rounded-md border"
            renderItem={(item, handle) => (
              <ItemRowView
                item={item}
                data={data}
                handle={handle}
                canEdit={canEdit}
                actions={actions}
                overnight={overnightText(legsByItem.get(item.id))}
                alternativeTo={
                  item.alternative_to_id ? titleById.get(item.alternative_to_id) : undefined
                }
              />
            )}
          />
        )}

        {canEdit && (
          <Button
            variant="outline"
            className="min-h-11 w-full border-dashed"
            onClick={() => actions.addItem(day)}
          >
            <Plus aria-hidden />
            新增行程項目
          </Button>
        )}

        <p className="flex items-start gap-2 text-sm">
          <BedDouble className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 break-words">
            過夜：{day.night_plan ? NIGHT_PLAN_LABELS[day.night_plan] : '待定'}
            {lodgingItems.length > 0 &&
              `（${lodgingItems
                .map((i) => data.lodgingsById.get(i.lodging_id as string)?.name ?? i.title)
                .join('、')}）`}
          </span>
        </p>

        {candidates.length > 0 && (
          <section aria-label={`${dayLabel(day.day_number)} 的候選活動`} className="space-y-1">
            <h3 className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Sparkles className="size-3.5" aria-hidden />
              候選活動（不算入行程）
            </h3>
            <ul className="space-y-1">
              {candidates.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground opacity-80"
                >
                  <StatusBadge status="candidate" />
                  <span className="min-w-0 break-words">{a.title}</span>
                  <SourceBadge
                    source={a.source_id ? data.sourcesById.get(a.source_id) : null}
                    pages={a.source_pages}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        <InlineEdit
          label="備註"
          value={day.notes}
          version={day.version}
          disabled={!canEdit}
          schema={notesSchema}
          onSave={(notes, version) => actions.setDayNotes(day, notes, version)}
        />
      </div>
    </article>
  )
}

function ItemRowView({
  item,
  data,
  handle,
  canEdit,
  actions,
  overnight,
  alternativeTo,
}: {
  item: ItemRow
  data: TripData
  handle: React.ReactNode
  canEdit: boolean
  actions: ItineraryActions
  overnight: string | null
  alternativeTo: string | undefined
}) {
  const start = time(item.start_time)
  const end = time(item.end_time)
  const price = priceSummary(item, data)
  const inactive = item.status === 'cancelled' || item.status === 'candidate'

  return (
    <div
      className={cn(
        'flex items-start gap-1 bg-card py-1 pr-1',
        !handle && 'pl-3',
        item.plan_role === 'alternative' && 'bg-violet-50/50 dark:bg-violet-950/20',
      )}
    >
      {handle}
      <div className={cn('min-w-0 flex-1 py-2', inactive && 'opacity-70')}>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{ITINERARY_KIND_LABELS[item.kind] ?? item.kind}</span>
          {(start || end) && (
            <span className="font-mono">
              {start ?? '?'}
              {end && `–${end}`}
            </span>
          )}
          {overnight && <span className="text-violet-700 dark:text-violet-300">{overnight}</span>}
        </p>
        <p className={cn('font-medium break-words', item.status === 'cancelled' && 'line-through')}>
          {item.title}
        </p>
        <div className="flex flex-wrap items-center gap-x-1">
          <StatusToggle
            status={item.status}
            disabled={!canEdit}
            onChange={(s) => void actions.setItemStatus(item, s)}
          />
          <PlanRoleBadge role={item.plan_role} />
          {alternativeTo && (
            <span className="text-xs break-words text-muted-foreground">
              替代「{alternativeTo}」
            </span>
          )}
          <SourceBadge
            source={item.source_id ? data.sourcesById.get(item.source_id) : null}
            pages={item.source_pages}
          />
        </div>
        <LinkedSummary item={item} data={data} />
        {item.place_name && (
          <p className="text-sm break-words text-muted-foreground">地點：{item.place_name}</p>
        )}
        {price && <p className="text-sm text-muted-foreground">預估費用：{price}</p>}
        {/* 項目的備註：有內容時可 inline 編輯；新增備註用「編輯」表單，避免每列都多一個按鈕 */}
        {item.notes && (
          <InlineEdit
            className="-ml-2"
            label="備註"
            value={item.notes}
            version={item.version}
            disabled={!canEdit}
            schema={itemNotesSchema}
            onSave={(notes, version) => actions.setItemNotes(item, notes, version)}
          />
        )}
      </div>
      {canEdit && (
        <RowActions
          label={item.title}
          onEdit={() => actions.editItem(item)}
          onDuplicate={() => void actions.duplicateItem(item)}
          onDelete={() => void actions.deleteItem(item)}
          status={item.status}
          onStatusChange={(s) => void actions.setItemStatus(item, s)}
        />
      )}
    </div>
  )
}
