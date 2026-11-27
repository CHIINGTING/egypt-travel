#!/usr/bin/env node
// 掃描 build 產物，確認沒有高權限 Supabase 金鑰被打包進前端。
// 用法：node scripts/check-bundle.mjs [distDir]（預設 dist）
//
// 檢查項目：
// 1. 字面字串 `service_role`。
// 2. `sb_secret_` 後面接著金鑰字元（新版 Secret Key 格式）。
//    注意：@supabase/supabase-js 本身含有 `startsWith("sb_secret_")` 這段判斷金鑰格式的程式碼，
//    只要 bundle 有用到 createClient 就會出現單獨的 `sb_secret_` 字面字串，
//    因此這裡要求後面至少接 10 個金鑰字元，才視為真正的金鑰。
// 3. JWT（舊版 anon / service_role key 都是 JWT，payload 經 base64url 編碼，
//    字面掃描看不到 `service_role`）：解碼 payload，role 為 service_role 即失敗。
// 4. 含密碼的 postgres:// 連線字串。
import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const RULES = [
  { name: 'service_role', regex: /service_role/g },
  { name: 'sb_secret_ key', regex: /sb_secret_[A-Za-z0-9_-]{10,}/g },
  // 4. 含密碼的資料庫連線字串（postgres://user:password@host）
  { name: 'database URL with password', regex: /postgres(?:ql)?:\/\/[^\s:/@'"`]+:[^\s@'"`]+@/g },
]

const JWT_REGEX = /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g

const distDir = path.resolve(process.argv[2] ?? 'dist')

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      yield* walk(full)
    } else if (entry.isFile()) {
      yield full
    }
  }
}

function lineOf(content, index) {
  return content.slice(0, index).split('\n').length
}

function jwtRole(token) {
  try {
    const payload = token.split('.')[1]
    const json = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return typeof json?.role === 'string' ? json.role : null
  } catch {
    return null
  }
}

/** 掃描單一檔案內容，回傳 findings。 */
function scanContent(content) {
  const findings = []
  for (const rule of RULES) {
    for (const match of content.matchAll(rule.regex)) {
      findings.push({ rule: rule.name, line: lineOf(content, match.index) })
    }
  }
  for (const match of content.matchAll(JWT_REGEX)) {
    if (jwtRole(match[0]) === 'service_role') {
      findings.push({ rule: 'JWT with role=service_role', line: lineOf(content, match.index) })
    }
  }
  return findings
}

async function main() {
  try {
    const s = await stat(distDir)
    if (!s.isDirectory()) throw new Error('not a directory')
  } catch {
    console.error(`[check-bundle] 找不到 ${distDir}，請先執行 npm run build。`)
    process.exit(2)
  }

  const findings = []
  let fileCount = 0
  for await (const file of walk(distDir)) {
    fileCount++
    // 以 latin1 讀取可涵蓋二進位檔，且 ASCII 關鍵字比對結果不變
    const content = await readFile(file, 'latin1')
    for (const f of scanContent(content)) {
      findings.push({ file: path.relative(process.cwd(), file), ...f })
    }
  }

  if (findings.length > 0) {
    console.error('[check-bundle] 發現疑似高權限金鑰，前端 bundle 不得包含：')
    for (const f of findings) {
      console.error(`  ${f.file}:${f.line}  ${f.rule}`)
    }
    process.exit(1)
  }

  console.log(`[check-bundle] OK：已掃描 ${fileCount} 個檔案，未發現高權限金鑰。`)
}

await main()
