// 用 src/schema 的 Zod Insert schema 驗證 seed 轉換後的資料庫列（欄位層級：長度、範圍、必填、
// 值域、價格規則…）。seed 檔格式與 DB 列不同（*_code、day 編號、sources[]…），因此先經過
// scripts/lib/seed-transform.mjs 的 transformSeeds()，再驗證轉換結果。
//
// src/schema 是 TypeScript：由 Node 的 type stripping 直接載入（Node >= 22.18）。

/** 載入 src/schema；Node 不支援 type stripping 時回傳錯誤訊息 */
export async function loadSchemas() {
  try {
    const mod = await import('../../src/schema/index.ts')
    return { schemas: mod.schemas, error: null }
  } catch (e) {
    return {
      schemas: null,
      error: `無法載入 src/schema（需要 Node >= 22.18 的 TypeScript type stripping）：${e.message}`,
    }
  }
}

/**
 * rows：transformSeeds() 的輸出 { table: row[] }
 * currencies：trips.supported_currencies（prices、exchange_rates 的幣別必須在其中）
 * 回傳錯誤字串陣列，格式「<table>.<code> <欄位>: <訊息>」
 */
export function validateRowsWithZod(schemas, rows, currencies = null) {
  const errors = []
  for (const [table, tableRows] of Object.entries(rows)) {
    const schema = schemas[table]?.Insert
    if (!schema) {
      errors.push(`${table}: src/schema 沒有這張表`)
      continue
    }
    for (const row of tableRows) {
      const where = `${table}.${row.code ?? row.id}`
      const result = schema.safeParse(row)
      if (!result.success) {
        for (const issue of result.error.issues) {
          const path = issue.path.join('.')
          errors.push(`${where}${path ? ` ${path}` : ''}: ${issue.message}（Zod）`)
        }
      }
      if (
        currencies &&
        (table === 'prices' || table === 'exchange_rates') &&
        row.currency != null &&
        !currencies.includes(row.currency)
      ) {
        errors.push(`${where} currency: 幣別 ${row.currency} 不在 supported_currencies 中（Zod）`)
      }
    }
  }
  return errors
}
