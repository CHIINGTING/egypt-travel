#!/usr/bin/env node
// 把 data/seeds/*.json 寫入 Supabase（insert-only，不覆蓋既有資料）。
// 規格：docs/DATA_SCHEMA.md §1、§10、§11；docs/ARCHITECTURE.md §5.1
//
// 用法：
//   node scripts/seed-apply.mjs --target local            # dry-run：列出將新增／已存在的筆數
//   node scripts/seed-apply.mjs --target local --apply    # 寫入本機 Supabase
//   node scripts/seed-apply.mjs --target remote           # dry-run（只讀）
//   node scripts/seed-apply.mjs --target remote --apply [--yes]   # 寫入遠端，需確認
//
// * 只使用 Publishable / anon key，走與網站相同的 Data API、RLS 與 trigger（會留下 revisions）。
//   拒絕 service_role、sb_secret_* 金鑰；不使用 DB 連線字串。
// * 主鍵為 uuidv5('<table>:<code>')，以 on conflict (id) do nothing 寫入：已存在的資料一律不修改。
// * 每批 ≤ 100 筆，依 app_settings.write_limit_per_minute 控制速度。

import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { assertPublicKey, parseDotenv } from './lib/seed-env.mjs'
import { chunk, collectTables, transformSeeds, unionColumns } from './lib/seed-transform.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const seedDir = join(root, 'data', 'seeds')
const BATCH_SIZE = 100
const BATCH_PAUSE_MS = 1000
const ID_QUERY_CHUNK = 50

// ---------------------------------------------------------------------------
// 參數
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const args = { target: null, apply: false, yes: false, help: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--apply') args.apply = true
    else if (a === '--yes' || a === '-y') args.yes = true
    else if (a === '--help' || a === '-h') args.help = true
    else if (a === '--target') args.target = argv[++i]
    else if (a.startsWith('--target=')) args.target = a.slice('--target='.length)
    else throw new Error(`未知的參數：${a}`)
  }
  return args
}

const USAGE = `用法：node scripts/seed-apply.mjs --target local|remote [--apply] [--yes]
  --target local    本機 Supabase（從 npx supabase status 取得 URL 與 publishable key）
  --target remote   遠端（從環境變數或 .env.local 的 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY）
  --apply           實際寫入（預設只是 dry-run）
  --yes             remote --apply 時略過互動確認`

// ---------------------------------------------------------------------------
// 連線設定
// ---------------------------------------------------------------------------
function resolveTarget(target) {
  if (target === 'local') {
    let status
    try {
      const out = execFileSync('npx', ['supabase', 'status', '-o', 'json'], {
        cwd: root,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      status = JSON.parse(out.slice(out.indexOf('{')))
    } catch (e) {
      throw new Error(`無法取得本機 Supabase 狀態（請先 npm run db:start）：${e.message}`, {
        cause: e,
      })
    }
    const url = status.API_URL
    const key = status.PUBLISHABLE_KEY ?? status.ANON_KEY
    if (!url || !/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) {
      throw new Error(`本機 API_URL 不是 localhost：${url}`)
    }
    return { url, key }
  }
  if (target === 'remote') {
    const file = join(root, '.env.local')
    const env = existsSync(file) ? parseDotenv(readFileSync(file, 'utf8')) : {}
    const url = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL
    const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY
    if (!url || !key) {
      throw new Error(
        '缺少 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY（環境變數或 .env.local）',
      )
    }
    if (!/^https:\/\//.test(url)) throw new Error(`遠端 URL 必須是 https：${url}`)
    return { url, key }
  }
  throw new Error(`--target 必須是 local 或 remote\n${USAGE}`)
}

// ---------------------------------------------------------------------------
// Data API
// ---------------------------------------------------------------------------
function makeClient({ url, key }) {
  const base = `${url.replace(/\/$/, '')}/rest/v1`
  const headers = { apikey: key, 'Content-Type': 'application/json' }
  if (key.split('.').length === 3) headers.Authorization = `Bearer ${key}`

  async function request(method, path, { body, prefer } = {}) {
    const res = await fetch(`${base}/${path}`, {
      method,
      headers: prefer ? { ...headers, Prefer: prefer } : headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const text = await res.text()
    const data = text ? JSON.parse(text) : null
    if (!res.ok) {
      const detail = data && typeof data === 'object' ? JSON.stringify(data) : text
      throw new Error(`${method} ${path.split('?')[0]} → HTTP ${res.status} ${detail}`)
    }
    return data
  }

  return {
    async existingIds(table, ids) {
      const found = new Set()
      for (const part of chunk(ids, ID_QUERY_CHUNK)) {
        const rows = await request('GET', `${table}?select=id&id=in.(${part.join(',')})`)
        for (const r of rows) found.add(r.id)
      }
      return found
    },
    async insertIgnoreDuplicates(table, rows) {
      const columns = unionColumns(rows)
      const inserted = await request(
        'POST',
        `${table}?on_conflict=id&columns=${columns.join(',')}&select=id`,
        {
          body: rows,
          prefer: 'resolution=ignore-duplicates,missing=default,return=representation',
        },
      )
      return inserted.map((r) => r.id)
    },
    async getRow(table, id, select) {
      const rows = await request('GET', `${table}?select=${select}&id=eq.${id}`)
      return rows[0] ?? null
    },
    async patchWhere(table, filters, patch) {
      return request('PATCH', `${table}?${filters}&select=id,version`, {
        body: patch,
        prefer: 'return=representation',
      })
    },
    async writeLimit() {
      try {
        const rows = await request(
          'GET',
          'app_settings?select=write_limit_per_minute,read_only&id=eq.1',
        )
        return rows[0] ?? null
      } catch {
        return null
      }
    },
  }
}

// ---------------------------------------------------------------------------
// 驗證（與 npm run seed:validate 相同）
// ---------------------------------------------------------------------------
function runValidator() {
  let out
  try {
    out = execFileSync(process.execPath, [join(root, 'scripts', 'validate-seeds.mjs'), '--json'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (e) {
    out = e.stdout ?? ''
  }
  try {
    return JSON.parse(out)
  } catch {
    return { ok: false, errors: [`無法解析 seed:validate 的輸出：${out.slice(0, 200)}`] }
  }
}

function loadSeedDocs() {
  return readdirSync(seedDir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({ file, doc: JSON.parse(readFileSync(join(seedDir, file), 'utf8')) }))
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// 終端機顯示寬度（全形字元算 2）
const width = (str) => [...str].reduce((n, ch) => n + (/[\u1100-\uffff]/.test(ch) ? 2 : 1), 0)
const padEnd = (str, n) => str + ' '.repeat(Math.max(0, n - width(str)))
const padStart = (str, n) => ' '.repeat(Math.max(0, n - width(str))) + str

async function confirmRemote(url) {
  if (!process.stdin.isTTY) throw new Error('remote --apply 需要互動確認，或加上 --yes')
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(
    `即將寫入遠端 ${url}（insert-only，不修改既有資料）。輸入 yes 繼續：`,
  )
  rl.close()
  if (answer.trim() !== 'yes') throw new Error('已取消')
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------
async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    console.log(USAGE)
    return 0
  }
  if (!args.target) throw new Error(`缺少 --target\n${USAGE}`)

  // 1. 驗證
  const validation = runValidator()
  if (!validation.ok) {
    console.error('seed:validate 失敗，停止：')
    for (const e of validation.errors ?? []) console.error(`  ${e}`)
    return 1
  }

  // 2. 轉換
  const { tables, errors: loadErrors } = collectTables(loadSeedDocs())
  const { rows, tripId, tripSourceId, errors } = transformSeeds(tables)
  const allErrors = [...loadErrors, ...errors]
  if (allErrors.length) {
    console.error('轉換失敗，停止：')
    for (const e of allErrors) console.error(`  ${e}`)
    return 1
  }

  // 3. 連線（只用 publishable key）
  const target = resolveTarget(args.target)
  assertPublicKey(target.key)
  const client = makeClient(target)
  const mode = args.apply ? 'APPLY' : 'DRY-RUN'
  console.log(`[seed-apply] ${mode} → ${args.target}（${target.url}）`)

  if (args.apply && args.target === 'remote' && !args.yes) await confirmRemote(target.url)

  const settings = await client.writeLimit()
  if (args.apply && settings?.read_only) {
    console.error('網站目前是唯讀（app_settings.read_only = true），停止。')
    return 1
  }
  // 留 20% 給同時在使用網站的旅伴
  const perMinute = Math.max(1, Math.floor((settings?.write_limit_per_minute ?? 600) * 0.8))

  // 4. 逐表處理
  const summary = []
  const written = [] // { at, n }：最近 1 分鐘的寫入，用於節流
  let tripCreated = false
  let failed = null
  const startedAt = Date.now()

  for (const [table, tableRows] of Object.entries(rows)) {
    const entry = { table, total: tableRows.length, inserted: 0, existing: 0 }
    summary.push(entry)
    try {
      const existing = await client.existingIds(
        table,
        tableRows.map((r) => r.id),
      )
      const missing = tableRows.filter((r) => !existing.has(r.id))
      entry.existing = existing.size
      if (!args.apply) {
        entry.inserted = missing.length // dry-run：將新增
        continue
      }
      for (const batch of chunk(missing, Math.max(1, Math.min(BATCH_SIZE, perMinute)))) {
        // 節流：最近 60 秒的寫入 + 本批 不超過 perMinute
        for (;;) {
          const now = Date.now()
          while (written.length && now - written[0].at > 60_000) written.shift()
          const recent = written.reduce((n, w) => n + w.n, 0)
          if (recent + batch.length <= perMinute || recent === 0) break
          await sleep(60_000 - (now - written[0].at) + 100)
        }
        if (written.length) await sleep(BATCH_PAUSE_MS)
        const ids = await client.insertIgnoreDuplicates(table, batch)
        written.push({ at: Date.now(), n: ids.length })
        entry.inserted += ids.length
        entry.existing += batch.length - ids.length // 檢查後才被別人建立的
        if (table === 'trips' && ids.includes(tripId)) tripCreated = true
        console.log(
          `  ${table}: 送出 ${batch.length} 筆，新增 ${ids.length} 筆（${((Date.now() - startedAt) / 1000).toFixed(1)}s）`,
        )
      }
    } catch (e) {
      entry.error = e.message
      failed = e
      break
    }
  }

  // 5. trips.source_id：只在 trip 未被修改過（本次新建立，或 version 仍為 1）且 source_id 為 null 時更新（帶 version 條件）
  let tripNote = null
  if (!failed && tripSourceId) {
    const current0 = args.apply
      ? await client.getRow('trips', tripId, 'id,version,source_id').catch(() => null)
      : null
    const untouched = tripCreated || (current0 && current0.version === 1)
    if (args.apply && untouched) {
      try {
        const current = current0
        if (current && current.source_id == null) {
          const updated = await client.patchWhere(
            'trips',
            `id=eq.${tripId}&version=eq.${current.version}&source_id=is.null`,
            { source_id: tripSourceId },
          )
          tripNote = updated.length
            ? `trips.source_id 已設定（version ${updated[0].version}）`
            : 'trips 在更新前已被修改，未設定 source_id'
        }
      } catch (e) {
        tripNote = `trips.source_id 設定失敗：${e.message}`
        failed = e
      }
    } else if (!args.apply) {
      const willCreate = summary.find((s) => s.table === 'trips')?.inserted > 0
      tripNote = willCreate
        ? '新建立 trip 後會設定 trips.source_id'
        : 'trip 已存在，不會修改 trips.source_id'
    } else {
      if (current0 && current0.source_id == null) {
        tripNote = '警告：trip 已被修改過且 source_id 為 null（依規則不修改，請手動設定）'
      }
    }
  }

  // 6. 摘要
  const label = args.apply ? ['新增', '略過（已存在）'] : ['將新增', '已存在']
  console.log('')
  const line = (a, b, c, extra = '') =>
    console.log(`${padEnd(a, 18)}${padStart(String(b), 10)}${padStart(String(c), 18)}${extra}`)
  line('table', label[0], label[1])
  let ins = 0
  let ex = 0
  for (const s of summary) {
    ins += s.inserted
    ex += s.existing
    line(s.table, s.inserted, s.existing, s.error ? `  錯誤：${s.error}` : '')
  }
  line('合計', ins, ex)
  if (tripNote) console.log(tripNote)
  if (failed) {
    console.error(`\n停止：${failed.message}`)
    return 1
  }
  if (!args.apply) console.log('\n這是 dry-run，沒有寫入任何資料。加上 --apply 才會寫入。')
  return 0
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(`[seed-apply] ${e.message}`)
    process.exit(1)
  },
)
