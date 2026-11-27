// 行程頁與地圖首頁共用的編輯動作：狀態、備註、複製、刪除（Undo）、排序、表單。
// 所有寫入都經過 repo（帶 expectedVersion）；表單與衝突對話框由 dialogs 呈現。
import { useMemo, useState, type ReactNode } from 'react'
import { useVersionedSave } from '@/components/entity/use-versioned-save'
import { useDuplicateRow, useReorder, useSoftDeleteWithUndo } from '@/data/mutations'
import type { Patch } from '@/schema'
import { dayLabel } from '@/lib/date'
import { STATUS_LABELS } from '@/lib/labels'
import { notify } from '@/lib/notify'
import { nextSortOrder } from '@/lib/sort-order'
import { formatDayValue } from './day-fields'
import { DayEditDialog } from './DayEditDialog'
import { DAY_FIELD_LABELS, ITEM_FIELD_LABELS } from './field-labels'
import { ItemFormDialog, type ItemFormTarget } from './ItemFormDialog'
import type { DayRow, ItemRow, TripData } from './use-trip-data'

export interface ItineraryActions {
  editDay: (day: DayRow) => void
  setDayStatus: (day: DayRow, status: string) => Promise<boolean>
  setDayNotes: (day: DayRow, notes: string | null, expectedVersion: number) => Promise<boolean>
  addItem: (day: DayRow) => void
  editItem: (item: ItemRow) => void
  setItemStatus: (item: ItemRow, status: string) => Promise<boolean>
  setItemNotes: (item: ItemRow, notes: string | null, expectedVersion: number) => Promise<boolean>
  duplicateItem: (item: ItemRow) => Promise<void>
  deleteItem: (item: ItemRow) => Promise<void>
  reorderItems: (items: readonly ItemRow[], from: number, to: number) => Promise<boolean>
}

export function useItineraryActions(data: TripData | undefined): {
  actions: ItineraryActions
  dialogs: ReactNode
} {
  const [dayForm, setDayForm] = useState<DayRow | null>(null)
  const [itemForm, setItemForm] = useState<ItemFormTarget | null>(null)
  const daySave = useVersionedSave('days', { labels: DAY_FIELD_LABELS, format: formatDayValue })
  const itemSave = useVersionedSave('itinerary_items', { labels: ITEM_FIELD_LABELS })
  const duplicate = useDuplicateRow('itinerary_items')
  const remove = useSoftDeleteWithUndo('itinerary_items')
  const reorder = useReorder('itinerary_items')
  const saveDay = daySave.save
  const saveItem = itemSave.save

  const actions = useMemo<ItineraryActions>(() => {
    async function run(promise: Promise<{ status: string }>, success: string) {
      try {
        const r = await promise
        if (r.status === 'saved') notify.success(success)
        return true
      } catch (e) {
        notify.error(e, '儲存失敗')
        return false
      }
    }
    return {
      editDay: setDayForm,
      setDayStatus: (day, status) =>
        run(
          saveDay(day.id, { status } as Patch<'days'>, day.version),
          `${dayLabel(day.day_number)} 已改為「${STATUS_LABELS[status]}」`,
        ),
      setDayNotes: (day, notes, version) => run(saveDay(day.id, { notes }, version), '已儲存備註'),
      addItem: (day) => setItemForm({ mode: 'create', day }),
      editItem: (item) => setItemForm({ mode: 'edit', item }),
      setItemStatus: (item, status) =>
        run(
          saveItem(item.id, { status } as Patch<'itinerary_items'>, item.version),
          `「${item.title}」已改為「${STATUS_LABELS[status]}」`,
        ),
      setItemNotes: (item, notes, version) =>
        run(saveItem(item.id, { notes }, version), '已儲存備註'),
      duplicateItem: async (item) => {
        const siblings = (item.day_id ? data?.itemsByDay.get(item.day_id) : data?.unscheduled) ?? []
        await duplicate(item, nextSortOrder(siblings, item.id))
      },
      deleteItem: async (item) => {
        await remove(item, item.title)
      },
      reorderItems: (items, from, to) => reorder(items, from, to),
    }
  }, [saveDay, saveItem, duplicate, remove, reorder, data])

  const dialogs = (
    <>
      {dayForm && (
        <DayEditDialog day={dayForm} open onOpenChange={(open) => !open && setDayForm(null)} />
      )}
      {data && <ItemFormDialog target={itemForm} data={data} onClose={() => setItemForm(null)} />}
      {daySave.conflictDialog}
      {itemSave.conflictDialog}
    </>
  )

  return { actions, dialogs }
}
