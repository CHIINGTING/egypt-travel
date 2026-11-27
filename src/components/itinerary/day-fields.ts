// 編輯某一天的欄位與衝突畫面的顯示方式
import type { FieldDef } from '@/components/entity/EntityForm'
import { displayValue } from '@/components/entity/conflict'
import { ITEM_STATUSES } from '@/schema'
import { NIGHT_PLAN_LABELS, STATUS_LABELS } from '@/lib/labels'
import { DAY_FIELD_LABELS } from './field-labels'

const L = DAY_FIELD_LABELS

export const DAY_FIELDS: readonly FieldDef[] = [
  {
    name: 'title',
    label: L.title as string,
    placeholder: '例如：開羅市區',
    hint: '可另外取的標題，留空則顯示地點',
  },
  { name: 'location_label', label: L.location_label as string, type: 'textarea', rows: 2 },
  { name: 'plan_text', label: L.plan_text as string, type: 'textarea', rows: 4 },
  {
    name: 'night_plan',
    label: L.night_plan as string,
    type: 'select',
    emptyOption: '待定',
    options: Object.entries(NIGHT_PLAN_LABELS).map(([value, label]) => ({ value, label })),
  },
  {
    name: 'status',
    label: L.status as string,
    type: 'select',
    options: ITEM_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] as string })),
  },
  { name: 'notes', label: L.notes as string, type: 'textarea', rows: 3 },
]

export function formatDayValue(key: string, value: unknown): string {
  if (value == null || value === '') return key === 'night_plan' ? '待定' : '（空白）'
  if (key === 'night_plan') return NIGHT_PLAN_LABELS[String(value)] ?? String(value)
  if (key === 'status') return STATUS_LABELS[String(value)] ?? String(value)
  return displayValue(value)
}
