import { Pencil } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import { Textarea } from '@/components/ui/textarea'
import type { z } from 'zod'
import { cn } from '@/lib/utils'
import { emptyToNull } from './form-schema'

export interface InlineEditProps {
  value: string | null
  /** 這筆資料目前的 version；開始編輯時記下，儲存時用它當 expectedVersion */
  version: number
  /** 欄位名稱（例如「備註」），用於按鈕與螢幕閱讀器 */
  label: string
  placeholder?: string
  disabled?: boolean
  /** 欄位的 Zod schema（nullable），與 DB constraint 一致 */
  schema?: z.ZodType
  /**
   * 儲存；expectedVersion 是開始編輯時的 version（編輯期間被別人修改會產生衝突，不會靜默覆蓋）。
   * 回傳 false 或拋出錯誤時保留輸入內容、維持編輯狀態。
   */
  onSave: (value: string | null, expectedVersion: number) => Promise<boolean>
  className?: string
}

/** 備註的 inline 編輯：點一下開始編輯，失焦即儲存，Esc 取消（REQUIREMENTS FR-2） */
export function InlineEdit({
  value,
  version,
  label,
  placeholder,
  disabled,
  schema,
  onSave,
  className,
}: InlineEditProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const cancelled = useRef(false)
  const startVersion = useRef(version)
  const id = useId()

  function start() {
    cancelled.current = false
    startVersion.current = version
    setDraft(value ?? '')
    setError(null)
    setEditing(true)
  }

  async function commit() {
    if (cancelled.current || saving) return
    const next = emptyToNull(draft) as string | null
    if (next === (value ?? null)) {
      setEditing(false)
      return
    }
    if (schema) {
      const r = schema.safeParse(next)
      if (!r.success) {
        setError(r.error.issues[0]?.message ?? '格式不正確')
        return
      }
    }
    setSaving(true)
    try {
      if (await onSave(next, startVersion.current)) setEditing(false)
    } catch {
      // 錯誤由呼叫端以 toast 顯示，保留輸入內容
    } finally {
      setSaving(false)
    }
  }

  if (editing) {
    return (
      <div className={cn('space-y-1', className)}>
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <Textarea
          id={id}
          autoFocus
          rows={3}
          value={draft}
          disabled={saving}
          aria-invalid={error ? true : undefined}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              cancelled.current = true
              setEditing(false)
            }
          }}
          className="text-base md:text-sm"
        />
        <p className="text-xs text-muted-foreground" role="status">
          {saving ? '儲存中…' : error ? null : '離開欄位即儲存，按 Esc 取消'}
        </p>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
    )
  }

  if (disabled) {
    return value ? (
      <p className={cn('text-sm break-words whitespace-pre-line', className)}>{value}</p>
    ) : null
  }

  return (
    <button
      type="button"
      onClick={start}
      className={cn(
        'group flex min-h-11 w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-accent',
        className,
      )}
      aria-label={value ? `編輯${label}` : `新增${label}`}
    >
      <Pencil className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      {value ? (
        <span className="min-w-0 break-words whitespace-pre-line">{value}</span>
      ) : (
        <span className="text-muted-foreground">{placeholder ?? `新增${label}`}</span>
      )}
    </button>
  )
}
