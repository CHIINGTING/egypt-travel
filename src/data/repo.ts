// 唯一的資料存取層（CLAUDE.md 絕對規則 5）。頁面與元件不得直接呼叫 supabase.from()。
//
// * 所有 update 都帶 expectedVersion：update … where id = :id and version = :expectedVersion。
//   影響 0 筆時讀取最新資料，回傳 version_conflict（附上 latest）或 not_found。
// * 刪除一律是 update set deleted_at = <now>（Soft Delete），絕不呼叫 .delete()。
// * version、created_at、updated_at 由 trigger 維護，不可由前端設定。
// * 寫入前用 Zod 驗證（src/schema）；資料庫的錯誤統一轉成 RepoError（src/data/errors.ts）。

import type { SupabaseClient } from '@supabase/supabase-js'
import type { z } from 'zod'
import {
  SYSTEM_FIELDS,
  schemas,
  type AppSettings,
  type Insert,
  type Patch,
  type Row,
  type TableName,
} from '@/schema'
import { moveItem, sortOrderBetween } from '@/lib/sort-order'
import {
  RepoError,
  errorMessage,
  toRepoError,
  type PostgrestErrorLike,
  type ValidationIssue,
} from './errors'
import { supabase } from './supabase'

/** repo 需要的 client 介面（測試時以 mock 取代） */
export type DbClient = Pick<SupabaseClient, 'from'>

export interface ListOptions {
  /** 預設只列出未刪除的資料；垃圾桶用 'only' */
  deleted?: 'exclude' | 'only' | 'include'
  /** 等值篩選，例如 { day_id: '…' } */
  eq?: Record<string, string | number | boolean | null>
}

/** 可拖曳排序的列 */
export interface SortableRow {
  id: string
  version: number
  sort_order: number
}

interface ApiResult<T> {
  data: T | null
  error: PostgrestErrorLike | null
  status?: number
}

const PAGE_SIZE = 1000
const COPY_SUFFIX = '（複本）'
const TITLE_KEYS = ['title', 'name', 'name_zh', 'name_en', 'name_original'] as const
/** 複製時不沿用的欄位 */
const NOT_COPIED = ['id', 'code', 'deleted_at']

const hasSortOrder = (table: TableName) => 'sort_order' in schemas[table].fields

export function createRepo(
  client: DbClient | null,
  options: { isOnline?: () => boolean; now?: () => Date } = {},
) {
  const isOnline =
    options.isOnline ?? (() => typeof navigator === 'undefined' || navigator.onLine !== false)
  const now = options.now ?? (() => new Date())

  function db(): DbClient {
    if (!client) throw new RepoError('not_configured', errorMessage('not_configured'))
    return client
  }

  /** 離線時不送出寫入（ARCHITECTURE §4.5：離線為唯讀） */
  function assertCanWrite() {
    db()
    if (!isOnline()) throw new RepoError('network', '目前離線，無法編輯。')
  }

  async function run<T>(request: PromiseLike<ApiResult<T>>): Promise<T> {
    let res: ApiResult<T>
    try {
      res = await request
    } catch (cause) {
      throw new RepoError('network', errorMessage('network'), { cause })
    }
    if (res.error) throw toRepoError(res.error, res.status)
    return res.data as T
  }

  function validate(schema: z.ZodType, values: unknown): Record<string, unknown> {
    if (values && typeof values === 'object') {
      const forbidden = SYSTEM_FIELDS.filter((k) => k in values)
      if (forbidden.length) {
        throw validationError([
          { path: forbidden.join(', '), message: '由資料庫自動維護，不可手動設定' },
        ])
      }
    }
    const result = schema.safeParse(values)
    if (!result.success) {
      throw validationError(
        result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      )
    }
    return result.data as Record<string, unknown>
  }

  function validationError(issues: ValidationIssue[]) {
    const detail = issues.map((i) => (i.path ? `${i.path}：${i.message}` : i.message)).join('；')
    return new RepoError('validation', `${errorMessage('validation')}${detail}`, { issues })
  }

  function assertVersion(expectedVersion: number) {
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
      throw validationError([{ path: 'version', message: '更新時必須提供目前的 version' }])
    }
  }

  // -------------------------------------------------------------------------
  // 讀取
  // -------------------------------------------------------------------------

  async function list<T extends TableName>(table: T, opts: ListOptions = {}): Promise<Row<T>[]> {
    const out: Row<T>[] = []
    for (let from = 0; ; from += PAGE_SIZE) {
      let q = db().from(table).select('*')
      const deleted = opts.deleted ?? 'exclude'
      if (deleted === 'exclude') q = q.is('deleted_at', null)
      else if (deleted === 'only') q = q.not('deleted_at', 'is', null)
      for (const [col, value] of Object.entries(opts.eq ?? {})) {
        q = value === null ? q.is(col, null) : q.eq(col, value)
      }
      if (deleted === 'only') {
        // 垃圾桶：最近刪除的在前。用 updated_at（刪除時由 DB trigger 以伺服器時間設定），
        // 不用 deleted_at（由瀏覽器時鐘產生，不同裝置的時鐘可能不準）。
        q = q.order('updated_at', { ascending: false })
      } else if (hasSortOrder(table)) {
        q = q.order('sort_order', { ascending: true })
      }
      q = q.order('created_at', { ascending: true }).order('id', { ascending: true })
      const page = await run<Row<T>[]>(q.range(from, from + PAGE_SIZE - 1))
      out.push(...(page ?? []))
      if (!page || page.length < PAGE_SIZE) return out
    }
  }

  /** 單筆（包含已刪除的資料）；不存在時回傳 null */
  async function get<T extends TableName>(table: T, id: string): Promise<Row<T> | null> {
    return run<Row<T> | null>(db().from(table).select('*').eq('id', id).maybeSingle())
  }

  async function getAppSettings(): Promise<AppSettings | null> {
    return run<AppSettings | null>(db().from('app_settings').select('*').eq('id', 1).maybeSingle())
  }

  // -------------------------------------------------------------------------
  // 寫入
  // -------------------------------------------------------------------------

  async function insert<T extends TableName>(table: T, values: Insert<T>): Promise<Row<T>> {
    assertCanWrite()
    const body = validate(schemas[table].Insert, values)
    return run<Row<T>>(db().from(table).insert(body).select().single())
  }

  /** 條件式 update：version 不符時回傳 version_conflict */
  async function writeVersioned<T extends TableName>(
    table: T,
    id: string,
    body: Record<string, unknown>,
    expectedVersion: number,
  ): Promise<Row<T>> {
    assertCanWrite()
    assertVersion(expectedVersion)
    const rows = await run<Row<T>[]>(
      db().from(table).update(body).eq('id', id).eq('version', expectedVersion).select(),
    )
    const updated = rows?.[0]
    if (updated) return updated
    const latest = await get(table, id)
    if (!latest) throw new RepoError('not_found', errorMessage('not_found'))
    throw new RepoError('version_conflict', errorMessage('version_conflict'), { latest })
  }

  async function updateUnchecked<T extends TableName>(
    table: T,
    id: string,
    patch: Record<string, unknown>,
    expectedVersion: number,
  ): Promise<Row<T>> {
    assertCanWrite()
    assertVersion(expectedVersion)
    const body = validate(schemas[table].Patch, patch)
    if (Object.keys(body).length === 0) {
      throw validationError([{ path: '', message: '沒有要更新的欄位' }])
    }
    return writeVersioned(table, id, body, expectedVersion)
  }

  /** 更新部分欄位；expectedVersion 必須是使用者開始編輯時看到的 version */
  function update<T extends TableName>(
    table: T,
    id: string,
    patch: Patch<T>,
    expectedVersion: number,
  ): Promise<Row<T>> {
    return updateUnchecked(table, id, patch as Record<string, unknown>, expectedVersion)
  }

  /** Soft Delete：update set deleted_at = now()。anon 沒有 DELETE 權限，也絕不呼叫 delete */
  function softDelete<T extends TableName>(
    table: T,
    id: string,
    expectedVersion: number,
  ): Promise<Row<T>> {
    return writeVersioned(table, id, { deleted_at: now().toISOString() }, expectedVersion)
  }

  function undelete<T extends TableName>(
    table: T,
    id: string,
    expectedVersion: number,
  ): Promise<Row<T>> {
    return writeVersioned(table, id, { deleted_at: null }, expectedVersion)
  }

  /**
   * 複製成新的一筆：不沿用 id、code、deleted_at；標題加上「（複本）」；
   * sort_order 排在原資料與 nextSortOrder（下一筆的 sort_order，最後一筆時省略）之間。
   */
  async function duplicate<T extends TableName>(
    table: T,
    source: Row<T>,
    opts: { nextSortOrder?: number | null } = {},
  ): Promise<Row<T>> {
    const { fields, Insert: insertSchema } = schemas[table]
    const src = source as Record<string, unknown>
    const values: Record<string, unknown> = {}
    for (const key of Object.keys(insertSchema.shape)) {
      if (!NOT_COPIED.includes(key) && key in src) values[key] = src[key]
    }

    const titleKey = TITLE_KEYS.find((k) => typeof values[k] === 'string')
    if (titleKey) {
      const fieldSchema = (fields as Record<string, { schema: z.ZodType }>)[titleKey]?.schema
      values[titleKey] = withCopySuffix(values[titleKey] as string, fieldSchema)
    }

    if (hasSortOrder(table) && typeof src.sort_order === 'number') {
      values.sort_order =
        sortOrderBetween(src.sort_order, opts.nextSortOrder ?? null) ?? src.sort_order
    }
    return insert(table, values as Insert<T>)
  }

  /**
   * 拖曳排序：把 items[from] 移到 to。只更新被移動的那一筆；
   * 間距太小時整個清單依新順序重新編號（逐筆帶 version 更新）。回傳被更新的列。
   */
  async function reorder<T extends TableName>(
    table: T,
    items: readonly SortableRow[],
    from: number,
    to: number,
  ): Promise<Row<T>[]> {
    if (!hasSortOrder(table)) {
      throw validationError([{ path: 'sort_order', message: `${table} 沒有排序欄位` }])
    }
    if (from === to) return []
    const moved = moveItem(items, from, to)
    const item = moved[to]
    if (!item) throw validationError([{ path: '', message: '排序位置不正確' }])
    const value = sortOrderBetween(
      moved[to - 1]?.sort_order ?? null,
      moved[to + 1]?.sort_order ?? null,
    )
    if (value != null) {
      return [await updateUnchecked(table, item.id, { sort_order: value }, item.version)]
    }
    const out: Row<T>[] = []
    for (const [i, it] of moved.entries()) {
      const target = i + 1
      if (it.sort_order === target) continue
      out.push(await updateUnchecked(table, it.id, { sort_order: target }, it.version))
    }
    return out
  }

  return {
    list,
    get,
    getAppSettings,
    insert,
    update,
    softDelete,
    undelete,
    duplicate,
    reorder,
  }
}

/** 加上「（複本）」；超過欄位長度上限時縮短原標題 */
export function withCopySuffix(title: string, schema?: z.ZodType): string {
  const chars = [...title]
  for (let keep = chars.length; keep >= 0; keep--) {
    const candidate = chars.slice(0, keep).join('') + COPY_SUFFIX
    if (!schema || schema.safeParse(candidate).success) return candidate
  }
  return title
}

export type Repo = ReturnType<typeof createRepo>

export const repo: Repo = createRepo(supabase)
