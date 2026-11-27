import { Hand, Lock, MapPinOff, WifiOff } from 'lucide-react'
import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { useMediaQuery } from '@/hooks/use-media-query'
import { useOnline } from '@/hooks/use-online'
import { cn } from '@/lib/utils'
import { LEG_STYLES, type LatLng, type MapLeg, type MapRegion } from './map-model'

// Leaflet 只在首頁需要：動態載入，避免主 bundle 變大
const TripMap = lazy(() => import('./TripMap'))

export interface MapPanelProps {
  regions: readonly MapRegion[]
  legs: readonly MapLeg[]
  highlightRegionIds: readonly string[]
  highlightLegKeys: readonly string[]
  focus: readonly LatLng[] | null
  onSelectRegion: (regionId: string) => void
  className?: string
}

/**
 * 地圖區塊：載入中、離線、圖磚失敗、地圖程式載入失敗都只在這個區塊顯示提示，行程清單照常使用。
 * 觸控裝置預設鎖定拖曳（單指滑動捲動頁面），按「移動地圖」後才能拖曳與兩指縮放。
 */
export function MapPanel({ className, ...props }: MapPanelProps) {
  const coarse = useMediaQuery('(pointer: coarse)')
  const [unlocked, setUnlocked] = useState<boolean | null>(null)
  const interactive = unlocked ?? !coarse
  const [tilesFailed, setTilesFailed] = useState(false)
  const online = useOnline()

  return (
    <div className={cn('relative isolate overflow-hidden rounded-lg border bg-muted', className)}>
      <MapErrorBoundary
        fallback={
          <MapNotice icon={<MapPinOff className="size-5" aria-hidden />}>
            地圖無法載入（可能是離線，或這台裝置還沒有地圖程式的快取）。下方的行程清單仍可使用。
          </MapNotice>
        }
      >
        <Suspense
          fallback={
            <p className="grid size-full place-items-center text-sm text-muted-foreground">
              地圖載入中…
            </p>
          }
        >
          <TripMap {...props} interactive={interactive} onTilesFailed={setTilesFailed} />
        </Suspense>
      </MapErrorBoundary>

      {(tilesFailed || !online) && (
        <p
          role="status"
          className="absolute right-2 bottom-6 left-2 z-[1000] flex items-start gap-2 rounded-md border bg-background/95 px-3 py-2 text-xs shadow"
        >
          <WifiOff className="size-4 shrink-0" aria-hidden />
          {online
            ? '地圖圖磚無法載入，只顯示標記與路線。行程清單仍可使用。'
            : '離線中：地圖圖磚可能無法顯示。行程清單仍可使用。'}
        </p>
      )}

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setUnlocked(!interactive)}
        aria-pressed={interactive}
        className="absolute top-2 right-2 z-[1000] min-h-11 shadow"
      >
        {interactive ? <Lock aria-hidden /> : <Hand aria-hidden />}
        {interactive ? '鎖定地圖' : '移動地圖'}
      </Button>
    </div>
  )
}

export function MapLegend({ className }: { className?: string }) {
  return (
    <ul
      aria-label="路線圖例"
      className={cn('flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground', className)}
    >
      {Object.entries(LEG_STYLES).map(([key, s]) => (
        <li key={key} className="flex items-center gap-1">
          <svg width="24" height="8" aria-hidden>
            <line
              x1="2"
              y1="4"
              x2="22"
              y2="4"
              stroke={s.color}
              strokeWidth={Math.min(s.weight, 4)}
              strokeDasharray={s.dashArray}
              strokeLinecap="round"
            />
          </svg>
          {s.label}
        </li>
      ))}
      <li className="flex items-center gap-1">
        <span className="inline-block size-2.5 rounded-full border border-dashed border-slate-400 bg-slate-100" />
        選擇性／僅供參考區域
      </li>
    </ul>
  )
}

function MapNotice({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex size-full items-center justify-center p-4">
      <p className="flex max-w-sm items-start gap-2 text-sm text-muted-foreground">
        {icon}
        {children}
      </p>
    </div>
  )
}

class MapErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
