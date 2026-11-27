import { spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it } from 'vitest'

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'check-bundle.mjs')
const dirs = []

function makeDist(files) {
  const dir = mkdtempSync(path.join(tmpdir(), 'check-bundle-'))
  dirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    const full = path.join(dir, name)
    mkdirSync(path.dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return dir
}

function run(dir) {
  return spawnSync(process.execPath, [script, dir], { encoding: 'utf8' })
}

function fakeJwt(payload) {
  const enc = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url')
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc(payload)}.signature_part`
}

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('check-bundle', () => {
  it('含密碼的 postgres 連線字串會失敗', () => {
    const dir = makeDist({
      'assets/a.js':
        'const u="postgresql://backup_reader:s3cr3t@db.example.supabase.co:5432/postgres"',
    })
    expect(run(dir).status).toBe(1)
  })

  it('不含密碼的 postgres 字樣不會誤判', () => {
    const dir = makeDist({ 'assets/a.js': 'const doc="postgres://host/db"' })
    expect(run(dir).status).toBe(0)
  })

  it('乾淨的 dist 結束碼為 0', () => {
    const dir = makeDist({ 'index.html': '<html></html>', 'assets/a.js': 'console.log(1)' })
    expect(run(dir).status).toBe(0)
  })

  it('supabase-js 內建的金鑰前綴判斷不算違規', () => {
    const dir = makeDist({
      'assets/a.js':
        'const isNew=e=>e.startsWith(`sb_publishable_`)||e.startsWith(`sb_secret_`);' +
        `const anon="${fakeJwt({ role: 'anon' })}";`,
    })
    expect(run(dir).status).toBe(0)
  })

  it.each([
    ['service_role 字面字串', 'const r = "service_role"'],
    ['sb_secret_ 金鑰', 'const k = "sb_secret_AbCdEf0123456789xyz"'],
    ['service_role JWT', `const k = "${fakeJwt({ role: 'service_role', iss: 'supabase' })}"`],
  ])('含有 %s 時結束碼非 0', (_label, content) => {
    const dir = makeDist({ 'assets/nested/a.js': content })
    const result = run(dir)
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('a.js')
  })

  it('dist 不存在時結束碼非 0', () => {
    expect(run(path.join(tmpdir(), 'does-not-exist-check-bundle')).status).not.toBe(0)
  })
})
