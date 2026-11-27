import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState, type ReactNode } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { TableName } from '@/schema'
import { cn } from '@/lib/utils'
import { changedFields, formSchemaFor, toTimeInput } from './form-schema'
import { ResponsiveDialog } from './ResponsiveDialog'

export interface FieldOption {
  value: string
  label: string
}

export interface FieldDef {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'select' | 'time'
  options?: readonly FieldOption[]
  /** select：允許「未指定」（值為 null） */
  emptyOption?: string
  placeholder?: string
  hint?: ReactNode
  rows?: number
}

export interface EntityFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  table: TableName
  fields: readonly FieldDef[]
  /** 編輯：目前的資料；新增：預設值 */
  initial: Record<string, unknown>
  mode: 'create' | 'edit'
  /**
   * 送出。edit 只收到有變更的欄位；create 收到所有欄位。
   * original 是開啟表單時的資料快照：更新時必須用 original.version 當 expectedVersion，
   * 不可用畫面上（可能已被 Realtime 更新）的 version，否則會靜默覆蓋別人的修改。
   * 回傳 true 時關閉表單；拋出錯誤時保留使用者輸入的內容。
   */
  onSubmit: (values: Record<string, unknown>, original: Record<string, unknown>) => Promise<boolean>
  /** 跨欄位規則（例如替代方案必須指定替代哪個項目）；回傳錯誤清單 */
  rules?: (values: Record<string, unknown>) => { name: string; message: string }[]
  /** 不在表單欄位中的額外內容（例如連結的交通資訊） */
  children?: ReactNode
}

type FormValues = Record<string, string>

function toFormValues(initial: Record<string, unknown>, fields: readonly FieldDef[]): FormValues {
  const out: FormValues = {}
  for (const f of fields) {
    const v = f.type === 'time' ? toTimeInput(initial[f.name]) : initial[f.name]
    out[f.name] = v == null ? '' : String(v)
  }
  return out
}

const controlClass = 'min-h-11 text-base md:text-sm'

/** 通用表單：Zod（與 DB constraint 一致）＋ react-hook-form；手機 Drawer、桌機 Dialog */
export function EntityForm(props: EntityFormProps) {
  // 每次開啟都重新建立表單，確保預設值是最新的資料
  if (!props.open) return null
  return <EntityFormInner {...props} />
}

function EntityFormInner({
  open,
  onOpenChange,
  title,
  description,
  table,
  fields,
  initial,
  mode,
  onSubmit,
  rules,
  children,
}: EntityFormProps) {
  const keys = useMemo(() => fields.map((f) => f.name), [fields])
  const schema = useMemo(() => formSchemaFor(table, keys), [table, keys])
  const [defaults] = useState(() => toFormValues(initial, fields))
  const [original] = useState(() => initial)
  const [notice, setNotice] = useState<string | null>(null)
  const form = useForm<FormValues>({
    defaultValues: defaults,
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
  })
  const { errors, isSubmitting } = form.formState
  const formId = `entity-form-${table}`

  const submit = form.handleSubmit(async (parsed) => {
    setNotice(null)
    const values = parsed as unknown as Record<string, unknown>
    const issues = rules?.({ ...original, ...values }) ?? []
    if (issues.length) {
      for (const i of issues) form.setError(i.name, { message: i.message })
      return
    }
    const payload = mode === 'edit' ? changedFields(original, values) : values
    if (mode === 'edit' && Object.keys(payload).length === 0) {
      setNotice('沒有任何變更。')
      return
    }
    try {
      if (await onSubmit(payload, original)) onOpenChange(false)
    } catch {
      // 錯誤訊息由呼叫端以 toast 顯示；保留使用者輸入的內容
    }
  })

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => !isSubmitting && onOpenChange(next)}
      title={title}
      description={description}
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button type="submit" form={formId} className="min-h-11" disabled={isSubmitting}>
            {isSubmitting ? '儲存中…' : mode === 'create' ? '新增' : '儲存'}
          </Button>
        </div>
      }
    >
      <form id={formId} onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
        {fields.map((f) => {
          const id = `${formId}-${f.name}`
          const error = errors[f.name]?.message
          const describedBy = error ? `${id}-error` : f.hint ? `${id}-hint` : undefined
          const common = {
            id,
            'aria-invalid': error ? true : undefined,
            'aria-describedby': describedBy,
            ...form.register(f.name),
          }
          return (
            <div key={f.name} className="space-y-1.5">
              <Label htmlFor={id}>{f.label}</Label>
              {f.type === 'textarea' ? (
                <Textarea
                  {...common}
                  rows={f.rows ?? 3}
                  placeholder={f.placeholder}
                  className="text-base md:text-sm"
                />
              ) : f.type === 'select' ? (
                <select
                  {...common}
                  className={cn(
                    controlClass,
                    'w-full rounded-md border border-input bg-background px-3 shadow-xs aria-invalid:border-destructive',
                  )}
                >
                  {f.emptyOption !== undefined && <option value="">{f.emptyOption}</option>}
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  {...common}
                  type={f.type === 'time' ? 'time' : 'text'}
                  placeholder={f.placeholder}
                  className={controlClass}
                />
              )}
              {f.hint && !error && (
                <p id={`${id}-hint`} className="text-xs text-muted-foreground">
                  {f.hint}
                </p>
              )}
              {error && (
                <p id={`${id}-error`} className="text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
          )
        })}
        {notice && (
          <p className="text-sm text-muted-foreground" role="status">
            {notice}
          </p>
        )}
        {children}
      </form>
    </ResponsiveDialog>
  )
}
