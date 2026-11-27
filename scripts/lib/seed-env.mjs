// seed-apply 的連線設定 helper（純函式）。

export function parseDotenv(text) {
  const env = {}
  for (const line of text.split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
    if (!m) continue
    env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2')
  }
  return env
}

function decodeJwtRole(key) {
  const parts = key.split('.')
  if (parts.length !== 3) return null
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role ?? null
  } catch {
    return null
  }
}

/** 只接受 publishable / anon key */
export function assertPublicKey(key) {
  if (!key) throw new Error('缺少 publishable key')
  if (key.startsWith('sb_secret_'))
    throw new Error('拒絕使用 sb_secret_* 金鑰，只能使用 Publishable Key')
  const role = decodeJwtRole(key)
  if (role && role !== 'anon')
    throw new Error(`拒絕使用 role = ${role} 的金鑰，只能使用 anon / Publishable Key`)
  if (!key.startsWith('sb_publishable_') && role !== 'anon') {
    throw new Error('金鑰不是 sb_publishable_* 或 anon JWT')
  }
}
