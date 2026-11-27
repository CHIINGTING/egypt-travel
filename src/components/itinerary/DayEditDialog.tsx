import { EntityForm } from '@/components/entity/EntityForm'
import { useVersionedSave } from '@/components/entity/use-versioned-save'
import type { Patch } from '@/schema'
import { dayLabel, formatDay } from '@/lib/date'
import { notify } from '@/lib/notify'
import { DAY_FIELDS, formatDayValue } from './day-fields'
import { DAY_FIELD_LABELS } from './field-labels'
import type { DayRow } from './use-trip-data'

/** 編輯某一天（title、location_label、plan_text、night_plan、status、notes） */
export function DayEditDialog({
  day,
  open,
  onOpenChange,
}: {
  day: DayRow
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { save, conflictDialog } = useVersionedSave('days', {
    labels: DAY_FIELD_LABELS,
    format: formatDayValue,
  })

  return (
    <>
      <EntityForm
        open={open}
        onOpenChange={onOpenChange}
        title={`編輯 ${dayLabel(day.day_number)}`}
        description={formatDay(day.date)}
        table="days"
        mode="edit"
        fields={DAY_FIELDS}
        initial={day}
        onSubmit={async (patch, original) => {
          try {
            const r = await save(day.id, patch as Patch<'days'>, original.version as number)
            if (r.status === 'saved') notify.success(`已儲存 ${dayLabel(day.day_number)}`)
            return true
          } catch (e) {
            notify.error(e, '儲存失敗')
            throw e
          }
        }}
      />
      {conflictDialog}
    </>
  )
}
