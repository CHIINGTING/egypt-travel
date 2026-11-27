import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { collectTables, transformSeeds } from './seed-transform.mjs'
import { loadSchemas, validateRowsWithZod } from './seed-zod.mjs'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

function realSeedRows() {
  const dir = path.join(root, 'data', 'seeds')
  const docs = readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((file) => ({ file, doc: JSON.parse(readFileSync(path.join(dir, file), 'utf8')) }))
  const { tables } = collectTables(docs)
  const { rows, errors } = transformSeeds(tables)
  return { rows, errors, currencies: tables.trips[0].supported_currencies }
}

describe('seed 的 Zod 驗證', async () => {
  const { schemas, error } = await loadSchemas()

  it('可以載入 src/schema', () => {
    expect(error).toBeNull()
    expect(Object.keys(schemas)).toContain('prices')
  })

  it('data/seeds 轉換後的所有列都通過 Zod Insert schema', () => {
    const { rows, errors, currencies } = realSeedRows()
    expect(errors).toEqual([])
    expect(validateRowsWithZod(schemas, rows, currencies)).toEqual([])
  })

  it('欄位錯誤會被回報（含表名、code、欄位）', () => {
    const { rows, currencies } = realSeedRows()
    const price = { ...rows.prices[0], amount: 1.234, currency: 'JPY' }
    const day = { ...rows.days[0], location_label: '' }
    const errors = validateRowsWithZod(
      schemas,
      { prices: [price], days: [day], unknown_table: [{}] },
      currencies,
    )
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringMatching(new RegExp(`^prices\\.${price.code} amount: `)),
        expect.stringMatching(new RegExp(`^prices\\.${price.code} currency: .*JPY`)),
        expect.stringMatching(new RegExp(`^days\\.${day.code} location_label: `)),
        'unknown_table: src/schema 沒有這張表',
      ]),
    )
  })

  it('歷史參考價格缺少 quoted_at 會被擋下', () => {
    const { rows } = realSeedRows()
    const hist = rows.prices.find((p) => p.price_type === 'historical_reference')
    expect(hist).toBeDefined()
    const errors = validateRowsWithZod(schemas, { prices: [{ ...hist, quoted_at: null }] })
    expect(errors.some((e) => e.includes('quoted_at'))).toBe(true)
  })
})
