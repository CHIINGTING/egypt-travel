import { useMemo } from 'react'
import { displayValue } from '@/components/entity/conflict'
import { EntityForm, type FieldDef } from '@/components/entity/EntityForm'
import { useVersionedSave } from '@/components/entity/use-versioned-save'
import { useInsertRow } from '@/data/mutations'
import { ITEM_STATUSES, type Insert, type Patch } from '@/schema'
import { dayLabel, formatDay } from '@/lib/date'
import { ITINERARY_KIND_LABELS, PLAN_ROLE_LABELS, STATUS_LABELS } from '@/lib/labels'
import { notify } from '@/lib/notify'
import { sortOrderAfterLast } from '@/lib/sort-order'
import { ITEM_FIELD_LABELS as L } from './field-labels'
import { LinkedSummary } from './LinkedSummary'
import { regionName, type DayRow, type ItemRow, type TripData } from './use-trip-data'

export type ItemFormTarget = { mode: 'create'; day: DayRow } | { mode: 'edit'; item: ItemRow }

const label = (k: string) => L[k] as string

/** 新增／編輯行程項目 */
export function ItemFormDialog({
  target,
  data,
  onClose,
}: {
  target: ItemFormTarget | null
  data: TripData
  onClose: () => void
}) {
  const format = useMemo(() => itemValueFormatter(data), [data])
  const { save, conflictDialog } = useVersionedSave('itinerary_items', { labels: L, format })
  const insert = useInsertRow('itinerary_items')

  const day =
    target?.mode === 'create'
      ? target.day
      : target
        ? data.days.find((d) => d.id === target.item.day_id)
        : undefined
  const item = target?.mode === 'edit' ? target.item : null
  const siblings = useMemo(
    () => (day ? data.itemsByDay.get(day.id) : data.unscheduled) ?? [],
    [day, data],
  )

  const fields: FieldDef[] = useMemo(
    () => [
      {
        name: 'kind',
        label: label('kind'),
        type: 'select',
        options: Object.entries(ITINERARY_KIND_LABELS).map(([value, l]) => ({ value, label: l })),
      },
      { name: 'title', label: label('title'), placeholder: '例如：菲萊神廟' },
      {
        name: 'day_id',
        label: label('day_id'),
        type: 'select',
        emptyOption: '尚未排入某天',
        options: data.days.map((d) => ({
          value: d.id,
          label: `${dayLabel(d.day_number)} ${formatDay(d.date)} ${d.location_label ?? ''}`.trim(),
        })),
      },
      { name: 'start_time', label: label('start_time'), type: 'time', hint: '當地時間' },
      { name: 'end_time', label: label('end_time'), type: 'time', hint: '當地時間' },
      {
        name: 'region_id',
        label: label('region_id'),
        type: 'select',
        emptyOption: '未指定',
        options: data.regions.map((r) => ({ value: r.id, label: regionName(r) })),
      },
      { name: 'place_name', label: label('place_name') },
      {
        name: 'plan_role',
        label: label('plan_role'),
        type: 'select',
        options: ['primary', 'alternative'].map((v) => ({
          value: v,
          label: PLAN_ROLE_LABELS[v] as string,
        })),
      },
      {
        name: 'alternative_to_id',
        label: label('alternative_to_id'),
        type: 'select',
        emptyOption: '無',
        hint: '方案為「替代方案」時必填',
        options: siblings
          .filter((i) => i.id !== item?.id && i.plan_role === 'primary')
          .map((i) => ({ value: i.id, label: i.title })),
      },
      {
        name: 'status',
        label: label('status'),
        type: 'select',
        options: ITEM_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] as string })),
      },
      { name: 'notes', label: label('notes'), type: 'textarea', rows: 3 },
    ],
    [data, siblings, item?.id],
  )

  if (!target) return conflictDialog

  const initial: Record<string, unknown> =
    target.mode === 'edit'
      ? target.item
      : { kind: 'activity', day_id: target.day.id, plan_role: 'primary', status: 'planned' }

  return (
    <>
      <EntityForm
        open
        onOpenChange={(open) => !open && onClose()}
        title={target.mode === 'edit' ? '編輯行程項目' : '新增行程項目'}
        description={day ? `${dayLabel(day.day_number)} ${formatDay(day.date)}` : '尚未排入某天'}
        table="itinerary_items"
        mode={target.mode}
        fields={fields}
        initial={initial}
        rules={(v) => {
          const issues: { name: string; message: string }[] = []
          if (v.plan_role === 'alternative' && v.alternative_to_id == null) {
            issues.push({ name: 'alternative_to_id', message: '替代方案必須指定替代哪個項目' })
          }
          if (v.plan_role !== 'alternative' && v.alternative_to_id != null) {
            issues.push({ name: 'alternative_to_id', message: '主方案不需要指定，請選「無」' })
          }
          return issues
        }}
        onSubmit={async (values, original) => {
          try {
            if (target.mode === 'edit') {
              const r = await save(
                target.item.id,
                values as Patch<'itinerary_items'>,
                original.version as number,
              )
              if (r.status === 'saved') notify.success('已儲存')
              return true
            }
            const dayId = (values.day_id as string | null) ?? null
            const list = (dayId ? data.itemsByDay.get(dayId) : data.unscheduled) ?? []
            const tripId = data.trip?.id
            if (!tripId) throw new Error('找不到旅程資料')
            await insert({
              ...values,
              trip_id: tripId,
              sort_order: sortOrderAfterLast(list),
            } as Insert<'itinerary_items'>)
            notify.success('已新增')
            return true
          } catch (e) {
            notify.error(e, target.mode === 'edit' ? '儲存失敗' : '新增失敗')
            throw e
          }
        }}
      >
        {item && <LinkedSummary item={item} data={data} />}
      </EntityForm>
      {conflictDialog}
    </>
  )
}

/** 衝突比較畫面：把 id 顯示成名稱 */
function itemValueFormatter(data: TripData) {
  return (key: string, value: unknown): string => {
    if (value == null || value === '') return '（空白）'
    const v = String(value)
    switch (key) {
      case 'kind':
        return ITINERARY_KIND_LABELS[v] ?? v
      case 'plan_role':
        return PLAN_ROLE_LABELS[v] ?? v
      case 'status':
        return STATUS_LABELS[v] ?? v
      case 'region_id':
        return regionName(data.regionsById.get(v))
      case 'day_id': {
        const d = data.days.find((x) => x.id === v)
        return d ? `${dayLabel(d.day_number)} ${formatDay(d.date)}` : v
      }
      case 'alternative_to_id':
        return data.items.find((i) => i.id === v)?.title ?? v
      default:
        return displayValue(value)
    }
  }
}
