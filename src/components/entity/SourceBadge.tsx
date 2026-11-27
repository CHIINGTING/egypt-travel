import { FileText } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { Row } from '@/schema'
import { VERIFICATION_LABELS } from '@/lib/labels'
import { cn } from '@/lib/utils'
import { formatPages } from './conflict'
import { ResponsiveDialog } from './ResponsiveDialog'

type Source = Pick<
  Row<'sources'>,
  | 'id'
  | 'code'
  | 'title'
  | 'author'
  | 'kind'
  | 'published_at'
  | 'verification_status'
  | 'redistribution'
  | 'url'
>

export interface SourceBadgeProps {
  source: Source | null | undefined
  pages?: readonly number[] | null
  /** 原文摘錄（例如 prices.original_text）；沒有時不顯示 */
  excerpt?: string | null
  className?: string
}

/** 來源代碼、頁碼、未查證標示；點擊顯示來源資訊與原文摘錄（FR-8） */
export function SourceBadge({ source, pages, excerpt, className }: SourceBadgeProps) {
  const [open, setOpen] = useState(false)
  if (!source) return null
  const unverified = source.verification_status !== 'verified'
  const pageText = formatPages(pages)

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md px-1 text-xs text-muted-foreground hover:bg-accent',
          className,
        )}
        aria-label={`來源 ${source.code}${pageText ? ` ${pageText}` : ''}${unverified ? '（未查證）' : ''}，顯示來源資訊`}
      >
        <span className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono">
          <FileText className="size-3" aria-hidden />
          {source.code}
          {pageText && <span>{pageText}</span>}
        </span>
        {unverified && (
          <span className="rounded border border-amber-300 px-1.5 py-0.5 text-amber-800 dark:text-amber-200">
            {VERIFICATION_LABELS[source.verification_status] ?? '未查證'}
          </span>
        )}
      </button>
      <ResponsiveDialog
        open={open}
        onOpenChange={setOpen}
        title={`來源 ${source.code}`}
        footer={
          <Button variant="outline" className="min-h-11" onClick={() => setOpen(false)}>
            關閉
          </Button>
        }
      >
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">標題</dt>
          <dd className="break-words">{source.title}</dd>
          <dt className="text-muted-foreground">作者</dt>
          <dd>{source.author ?? '待定'}</dd>
          <dt className="text-muted-foreground">日期</dt>
          <dd>{source.published_at ?? '待定'}</dd>
          <dt className="text-muted-foreground">頁碼</dt>
          <dd>{pageText ?? '未標示'}</dd>
          <dt className="text-muted-foreground">查證</dt>
          <dd>{VERIFICATION_LABELS[source.verification_status] ?? source.verification_status}</dd>
          {source.url && (
            <>
              <dt className="text-muted-foreground">網址</dt>
              <dd className="break-all">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  {source.url}
                </a>
              </dd>
            </>
          )}
        </dl>
        {excerpt ? (
          <blockquote className="mt-4 border-l-4 pl-3 text-sm break-words whitespace-pre-line">
            {excerpt}
          </blockquote>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">這筆資料沒有原文摘錄。</p>
        )}
        {source.redistribution !== 'permitted' && (
          <p className="mt-3 text-xs text-muted-foreground">
            原始檔案未確認可公開，網站只顯示書目與頁碼。
          </p>
        )}
      </ResponsiveDialog>
    </>
  )
}
