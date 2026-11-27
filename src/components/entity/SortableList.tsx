import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { GripVertical } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface SortableListProps<T extends { id: string }> {
  items: readonly T[]
  /** 停用拖曳（不能編輯時） */
  disabled?: boolean
  /** 把 items[from] 移到 to；回傳 false 表示失敗（清單會由呼叫端重新讀取） */
  onReorder: (items: readonly T[], from: number, to: number) => Promise<boolean>
  renderItem: (item: T, handle: ReactNode) => ReactNode
  getLabel: (item: T) => string
  className?: string
}

/**
 * 拖曳排序（ARCHITECTURE §4.3）：只能從把手拖曳；手機長按把手 0.25 秒啟動，避免和捲動衝突；
 * 鍵盤：Tab 到把手後按空白鍵開始、方向鍵移動、空白鍵放下。
 * 儲存期間先顯示新的順序，失敗時恢復為資料庫的順序。
 */
export function SortableList<T extends { id: string }>({
  items,
  disabled,
  onReorder,
  renderItem,
  getLabel,
  className,
}: SortableListProps<T>) {
  const [pending, setPending] = useState<T[] | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const shown = pending ?? items

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e
    if (!over || active.id === over.id) return
    const from = items.findIndex((i) => i.id === active.id)
    const to = items.findIndex((i) => i.id === over.id)
    if (from < 0 || to < 0) return
    const next = [...items]
    const [moved] = next.splice(from, 1)
    if (!moved) return
    next.splice(to, 0, moved)
    setPending(next)
    void onReorder(items, from, to).finally(() => setPending(null))
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: {
          draggable: '按空白鍵開始移動，用方向鍵調整位置，再按空白鍵放下，按 Esc 取消。',
        },
        announcements: {
          onDragStart: () => '開始移動',
          onDragOver: () => '移動中',
          onDragEnd: () => '已放下',
          onDragCancel: () => '已取消移動',
        },
      }}
    >
      <SortableContext items={shown.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ul className={className}>
          {shown.map((item) => (
            <SortableRowItem
              key={item.id}
              id={item.id}
              label={getLabel(item)}
              disabled={disabled || pending !== null}
            >
              {(handle) => renderItem(item, handle)}
            </SortableRowItem>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  )
}

function SortableRowItem({
  id,
  label,
  disabled,
  children,
}: {
  id: string
  label: string
  disabled: boolean
  children: (handle: ReactNode) => ReactNode
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled })

  const handle = disabled ? null : (
    <button
      type="button"
      ref={setActivatorNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`拖曳排序：${label}`}
      className="flex size-11 shrink-0 cursor-grab touch-manipulation items-center justify-center rounded-md text-muted-foreground select-none hover:bg-accent active:cursor-grabbing"
    >
      <GripVertical className="size-5" aria-hidden />
    </button>
  )

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(isDragging && 'relative z-10 opacity-80 shadow-lg')}
    >
      {children(handle)}
    </li>
  )
}
