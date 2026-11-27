// Leaflet 地圖（以 React.lazy 動態載入，不放進主 bundle）。
// 圖磚：OpenStreetMap（必須顯示 attribution）。圖磚載入失敗時由 onTilesFailed 通知外層顯示提示。
import 'leaflet/dist/leaflet.css'
import './trip-map.css'
import type { LatLngBoundsExpression, Map as LeafletMap } from 'leaflet'
import { useEffect, useRef } from 'react'
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet'
import { EGYPT_BOUNDS } from '@/lib/region-geo'
import { LEG_STYLES, type LatLng, type MapLeg, type MapRegion } from './map-model'

export interface TripMapProps {
  regions: readonly MapRegion[]
  legs: readonly MapLeg[]
  highlightRegionIds: readonly string[]
  highlightLegKeys: readonly string[]
  /** 要飛過去的範圍；null = 不移動 */
  focus: readonly LatLng[] | null
  /** 是否可拖曳／縮放（手機預設關閉，避免和頁面捲動衝突） */
  interactive: boolean
  onSelectRegion: (regionId: string) => void
  onTilesFailed: (failed: boolean) => void
}

const TONE_STYLE: Record<MapRegion['tone'], { color: string; fill: string; opacity: number }> = {
  main: { color: '#0c4a6e', fill: '#0ea5e9', opacity: 1 },
  idle: { color: '#475569', fill: '#cbd5e1', opacity: 0.8 },
  optional: { color: '#94a3b8', fill: '#e2e8f0', opacity: 0.7 },
  reference: { color: '#94a3b8', fill: '#f1f5f9', opacity: 0.55 },
}

export default function TripMap({
  regions,
  legs,
  highlightRegionIds,
  highlightLegKeys,
  focus,
  interactive,
  onSelectRegion,
  onTilesFailed,
}: TripMapProps) {
  const anyHighlight = highlightRegionIds.length > 0 || highlightLegKeys.length > 0
  const loaded = useRef(0)
  const failed = useRef(0)

  return (
    <MapContainer
      bounds={EGYPT_BOUNDS as LatLngBoundsExpression}
      className="size-full"
      scrollWheelZoom={false}
      dragging={interactive}
      touchZoom={interactive}
      doubleClickZoom={interactive}
      keyboard={false}
      attributionControl
      zoomSnap={0.5}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
        maxZoom={18}
        eventHandlers={{
          tileload: () => {
            loaded.current++
            onTilesFailed(false)
          },
          tileerror: () => {
            failed.current++
            if (loaded.current === 0 && failed.current >= 3) onTilesFailed(true)
          },
        }}
      />
      <InteractionSync interactive={interactive} />
      <FocusSync focus={focus} />

      {legs.map((leg) => {
        const s = LEG_STYLES[leg.style]
        const active = highlightLegKeys.includes(leg.key)
        return (
          <Polyline
            key={`${leg.key}-${active ? 'on' : 'off'}`}
            positions={leg.points}
            pathOptions={{
              color: s.color,
              dashArray: s.dashArray,
              weight: active ? s.weight + 2 : s.weight,
              opacity: anyHighlight && !active ? 0.25 : s.opacity,
              lineCap: 'round',
            }}
            interactive={false}
          />
        )
      })}

      {regions.map((r) => {
        const tone = TONE_STYLE[r.tone]
        const active = highlightRegionIds.includes(r.id)
        const permanent = r.tone === 'main' || active
        return (
          <CircleMarker
            key={`${r.id}-${active ? 'on' : 'off'}-${permanent ? 'p' : 'h'}`}
            center={r.latLng}
            radius={active ? 10 : r.tone === 'main' ? 7 : 5}
            pathOptions={{
              color: active ? '#0369a1' : tone.color,
              fillColor: active ? '#f59e0b' : tone.fill,
              fillOpacity: anyHighlight && !active ? tone.opacity * 0.5 : tone.opacity,
              opacity: anyHighlight && !active ? tone.opacity * 0.6 : tone.opacity,
              weight: active ? 3 : 2,
              dashArray: r.tone === 'reference' || r.tone === 'optional' ? '2 3' : undefined,
            }}
            bubblingMouseEvents={false}
            eventHandlers={{ click: () => onSelectRegion(r.id) }}
          >
            <Tooltip
              permanent={permanent}
              interactive
              direction={r.label}
              offset={r.label === 'left' ? [-8, 0] : [8, 0]}
              className={`region-label region-label--${r.tone}${active ? ' region-label--active' : ''}`}
            >
              {/* Leaflet 的 tooltip click 事件不會傳到 react-leaflet，改用 React 的 onClick */}
              <span
                className="region-label__body"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectRegion(r.id)
                }}
              >
                <span className="region-label__name">{r.name}</span>
                {r.dayText ? (
                  <span className="region-label__days">{r.dayText}</span>
                ) : (
                  <span className="region-label__days">
                    {r.tone === 'reference'
                      ? '僅供參考'
                      : r.tone === 'optional'
                        ? '選擇性'
                        : '未排入'}
                  </span>
                )}
              </span>
            </Tooltip>
          </CircleMarker>
        )
      })}
    </MapContainer>
  )
}

/** 拖曳／兩指縮放的開關（關閉時單指滑動會捲動頁面，不會被地圖攔下） */
function InteractionSync({ interactive }: { interactive: boolean }) {
  const map = useMap()
  useEffect(() => {
    const handlers = [map.dragging, map.touchZoom, map.doubleClickZoom, map.scrollWheelZoom]
    for (const h of handlers) {
      if (interactive) h.enable()
      else h.disable()
    }
  }, [map, interactive])
  return null
}

function FocusSync({ focus }: { focus: readonly LatLng[] | null }) {
  const map = useMap()
  const key = focus ? JSON.stringify(focus) : null
  useEffect(() => {
    if (!key) return
    const points = JSON.parse(key) as LatLng[]
    flyTo(map, points)
  }, [map, key])
  return null
}

function flyTo(map: LeafletMap, points: LatLng[]) {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (points.length === 0) return
  if (points.length === 1) {
    map.flyTo(points[0] as LatLng, Math.max(map.getZoom(), 8), { animate: !reduce, duration: 0.8 })
    return
  }
  map.flyToBounds(points, { padding: [48, 48], maxZoom: 9, animate: !reduce, duration: 0.8 })
}
