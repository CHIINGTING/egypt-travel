// Zod schemas（每張表一個）。型別由此 infer。規格：docs/DATA_SCHEMA.md §8。
import type { z } from 'zod'
import { activities } from './activities.ts'
import { attachments } from './attachments.ts'
import { attractions } from './attractions.ts'
import { checklistItems } from './checklist-items.ts'
import { days } from './days.ts'
import { essentials } from './essentials.ts'
import { exchangeRates } from './exchange-rates.ts'
import { itineraryItems } from './itinerary-items.ts'
import { links } from './links.ts'
import { lodgings } from './lodgings.ts'
import { prices } from './prices.ts'
import { products } from './products.ts'
import { regions } from './regions.ts'
import { restaurants } from './restaurants.ts'
import { sourceLinks } from './source-links.ts'
import { sources } from './sources.ts'
import { appSettings, revisions } from './system.ts'
import { transports } from './transports.ts'
import { trips } from './trips.ts'
import { vendors } from './vendors.ts'

export * from './common.ts'
export { appSettings, revisions }

/** 所有 Entity 表（key = 資料表名稱，順序同 app.audited_tables()） */
export const schemas = {
  trips,
  regions,
  sources,
  source_links: sourceLinks,
  attachments,
  days,
  itinerary_items: itineraryItems,
  transports,
  lodgings,
  attractions,
  activities,
  restaurants,
  vendors,
  prices,
  essentials,
  products,
  links,
  exchange_rates: exchangeRates,
  checklist_items: checklistItems,
}

export type TableName = keyof typeof schemas
export const TABLE_NAMES = Object.keys(schemas) as TableName[]

export type Row<T extends TableName> = z.output<(typeof schemas)[T]['Row']>
export type Insert<T extends TableName> = z.input<(typeof schemas)[T]['Insert']>
export type Patch<T extends TableName> = z.input<(typeof schemas)[T]['Patch']>

export type AppSettings = z.output<typeof appSettings.Row>
export type Revision = z.output<typeof revisions.Row>

export type TripRow = Row<'trips'>
export type DayRow = Row<'days'>
export type RegionRow = Row<'regions'>
