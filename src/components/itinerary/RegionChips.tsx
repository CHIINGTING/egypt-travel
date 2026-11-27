import { MapPin } from 'lucide-react'
import { regionGeo } from '@/lib/region-geo'
import { cn } from '@/lib/utils'
import { regionName, type TripData } from './use-trip-data'

/** 當天推導出的區域（主方案）與替代方案區域；推導不出時顯示「未指定區域」 */
export function RegionChips({
  regionIds,
  alternativeIds = [],
  data,
  selectedRegionId,
  onSelect,
}: {
  regionIds: readonly string[]
  alternativeIds?: readonly string[]
  data: TripData
  selectedRegionId?: string | null
  onSelect?: (regionId: string) => void
}) {
  if (regionIds.length === 0 && alternativeIds.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-dashed px-2 py-0.5 text-xs text-muted-foreground">
        <MapPin className="size-3" aria-hidden />
        未指定區域
      </span>
    )
  }
  const chip = (id: string, alternative: boolean) => {
    const region = data.regionsById.get(id)
    const name = regionName(region)
    const noGeo = !regionGeo(region?.code)
    const className = cn(
      'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs whitespace-nowrap',
      alternative
        ? 'border-dashed border-violet-400 text-violet-700 dark:text-violet-300'
        : 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950 dark:text-sky-100',
      selectedRegionId === id && 'ring-2 ring-sky-500',
    )
    const content = (
      <>
        <MapPin className="size-3" aria-hidden />
        {alternative ? `替代：${name}` : name}
        {noGeo && <span className="sr-only">（地圖上沒有標記）</span>}
      </>
    )
    return onSelect ? (
      <button
        key={`${alternative ? 'alt' : 'main'}-${id}`}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onSelect(id)
        }}
        className="inline-flex min-h-11 items-center"
        aria-pressed={selectedRegionId === id}
      >
        <span className={className}>{content}</span>
      </button>
    ) : (
      <span key={`${alternative ? 'alt' : 'main'}-${id}`} className={className}>
        {content}
      </span>
    )
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {regionIds.map((id) => chip(id, false))}
      {alternativeIds.map((id) => chip(id, true))}
    </span>
  )
}
