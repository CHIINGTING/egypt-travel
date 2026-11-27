// 統一的資料存取錯誤。頁面只需要看 kind，不需要解析 PostgREST / Postgres 的錯誤碼。
//
// 錯誤來源（supabase/migrations/20261127120000_foundation.sql、_entities.sql）：
//   app.before_write()          P0001 'site is read-only'   hint = read_only
//                               P0001 'too many writes'     hint = rate_limited
//   app.enforce_row_cap()       P0001 'row limit reached…'  hint = row_cap
//   app.check_currency_supported 23514                      hint = currency_not_supported
//   CHECK / NOT NULL / UNIQUE / FK  23xxx；型別錯誤 22xxx
//   update … where version = :expected 影響 0 筆 → version_conflict（由 repo 判斷）

export type RepoErrorKind =
  | 'version_conflict'
  | 'read_only'
  | 'rate_limited'
  | 'row_cap'
  | 'validation'
  | 'not_found'
  | 'network'
  | 'not_configured'
  | 'unknown'

export interface ValidationIssue {
  path: string
  message: string
}

export interface PostgrestErrorLike {
  message?: string
  code?: string
  details?: string | null
  hint?: string | null
}

export class RepoError extends Error {
  readonly kind: RepoErrorKind
  /** Postgres SQLSTATE 或 PostgREST 錯誤碼 */
  readonly code: string | undefined
  /** validation：欄位錯誤 */
  readonly issues: ValidationIssue[]
  /** version_conflict：目前資料庫中的最新內容（給衝突比較畫面使用） */
  readonly latest: unknown

  constructor(
    kind: RepoErrorKind,
    message: string,
    options: { code?: string; issues?: ValidationIssue[]; latest?: unknown; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause })
    this.name = 'RepoError'
    this.kind = kind
    this.code = options.code
    this.issues = options.issues ?? []
    this.latest = options.latest
  }
}

export const isRepoError = (e: unknown): e is RepoError => e instanceof RepoError

/** PostgREST 回傳的 error（以及 HTTP status）→ RepoError */
export function toRepoError(error: PostgrestErrorLike, status?: number): RepoError {
  const code = error.code || undefined
  const hint = error.hint ?? ''
  const message = error.message ?? ''
  const opts = { code, cause: error }

  if (hint === 'read_only') return new RepoError('read_only', MESSAGES.read_only, opts)
  if (hint === 'rate_limited' || status === 429) {
    return new RepoError('rate_limited', MESSAGES.rate_limited, opts)
  }
  if (hint === 'row_cap') return new RepoError('row_cap', MESSAGES.row_cap, opts)

  // fetch 失敗（離線、DNS、CORS、逾時）：postgrest-js 回傳 status 0、code ''
  if (status === 0 || (!code && /fetch|network|abort/i.test(message))) {
    return new RepoError('network', MESSAGES.network, opts)
  }
  if (status === 502 || status === 503 || status === 504) {
    return new RepoError('network', MESSAGES.network, opts)
  }

  if (code && (code.startsWith('23') || code.startsWith('22'))) {
    return new RepoError('validation', `${MESSAGES.validation}${validationDetail(error)}`, opts)
  }
  // PGRST204：欄位不存在；PGRST102：JSON 格式錯誤
  if (code === 'PGRST204' || code === 'PGRST102') {
    return new RepoError('validation', `${MESSAGES.validation}${message}`, opts)
  }
  if (code === 'PGRST116') return new RepoError('not_found', MESSAGES.not_found, opts)

  return new RepoError('unknown', message || MESSAGES.unknown, opts)
}

function validationDetail(error: PostgrestErrorLike): string {
  switch (error.code) {
    case '23505':
      return '資料重複（代碼或其他唯一欄位已存在）'
    case '23503':
      return '關聯的資料不存在'
    case '23502':
      return '缺少必填欄位'
    case '23514':
      return error.hint === 'currency_not_supported'
        ? '幣別不在旅程支援的幣別中'
        : `不符合資料規則（${constraintName(error.message) ?? '檢查條件'}）`
    default:
      return error.message ?? ''
  }
}

const constraintName = (message?: string) => message?.match(/constraint "([^"]+)"/)?.[1]

const MESSAGES: Record<RepoErrorKind, string> = {
  version_conflict: '這筆資料剛被別人修改，請載入最新版本後再試。',
  read_only: '網站目前暫停編輯。',
  rate_limited: '目前寫入太頻繁，請稍候一分鐘再試。',
  row_cap: '這類資料已達筆數上限，無法再新增。',
  validation: '資料格式不正確：',
  not_found: '找不到這筆資料（可能已被刪除）。',
  network: '網路連線失敗，請確認網路後再試。',
  not_configured: '尚未設定資料庫連線。',
  unknown: '發生未預期的錯誤。',
}

export function errorMessage(kind: RepoErrorKind): string {
  return MESSAGES[kind]
}

/** 顯示給使用者的錯誤訊息（繁體中文） */
export function describeError(e: unknown): string {
  if (isRepoError(e)) {
    if (e.kind === 'validation' && e.issues.length) {
      return `${MESSAGES.validation}${e.issues.map((i) => (i.path ? `${i.path}：${i.message}` : i.message)).join('；')}`
    }
    return e.message
  }
  return MESSAGES.unknown
}
