import { useCallback, useMemo, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import DeckGL from '@deck.gl/react'
import { PathLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import { PathStyleExtension } from '@deck.gl/extensions'
import type { PickingInfo } from '@deck.gl/core'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import Map from 'react-map-gl/maplibre'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FloodSpot, LiveOrder, LiveRider } from '../../lib/types'
import {
  GHOST_RGB,
  INITIAL_VIEW_STATE,
  MAP_STYLE,
  RGBA,
  TEAL_RGB,
  orderFillColor,
  orderStrokeColor,
  riderFillColor,
  statusLabel,
  trailColors,
  type RiderRoute,
  type MergedStore,
  type RiderTrail,
  type SelectedEntity,
} from './live-utils'

export interface LiveMapProps {
  floodSpots: FloodSpot[]
  stores: MergedStore[]
  orders: LiveOrder[]
  rushlessRiders: LiveRider[]
  baselineRiders: LiveRider[]
  rushlessTrails?: RiderTrail[]
  baselineTrails?: RiderTrail[]
  /** each rider's real road route still ahead, from the simulation */
  rushlessRoutes?: RiderRoute[]
  baselineRoutes?: RiderRoute[]
  showRushLess: boolean
  showBaseline: boolean
  onSelectEntity: (entity: SelectedEntity) => void
}

const TOOLTIP_STYLE: Partial<CSSStyleDeclaration> = {
  backgroundColor: 'rgb(var(--paper))',
  color: 'rgb(var(--ink))',
  border: '1px solid rgb(var(--line))',
  borderRadius: '6px',
  padding: '6px 10px',
  fontSize: '12px',
  lineHeight: '1.4',
  boxShadow: '0 1px 2px rgba(26,29,33,.06), 0 8px 24px rgba(26,29,33,.06)',
}

export function LiveMap({
  floodSpots,
  stores,
  orders,
  rushlessRiders,
  baselineRiders,
  rushlessTrails = [],
  baselineTrails = [],
  rushlessRoutes = [],
  baselineRoutes = [],
  showRushLess,
  showBaseline,
  onSelectEntity,
}: LiveMapProps) {
  const [mapError, setMapError] = useState(false)
  const reducedMotion = useReducedMotion()
  const riderTransitions = useMemo(
    () => (reducedMotion ? undefined : { getPosition: 300 }),
    [reducedMotion],
  )

  const handleClick = useCallback(
    (info: PickingInfo) => {
      if (!info.picked || !info.object) return
      if (info.layer?.id === 'rushless-riders') {
        onSelectEntity({ kind: 'rider', rider: info.object as LiveRider })
      } else if (info.layer?.id === 'orders') {
        onSelectEntity({ kind: 'order', order: info.object as LiveOrder })
      }
    },
    [onSelectEntity],
  )

  const getTooltip = useCallback((info: PickingInfo) => {
    if (!info.picked || !info.object) return null
    const layerId = info.layer?.id

    if (layerId === 'rushless-riders') {
      const r = info.object as LiveRider
      return {
        text: `Rider ${r.id}\n${statusLabel(r.status)} (${Math.round(r.fatigue * 100)}% fatigue)`,
        style: TOOLTIP_STYLE,
      }
    }

    if (layerId === 'orders') {
      const o = info.object as LiveOrder
      const eta =
        Number.isFinite(o.eta_lo) && Number.isFinite(o.eta_hi)
          ? `ETA ${Math.round(o.eta_lo)}–${Math.round(o.eta_hi)} min`
          : 'ETA pending'
      return {
        text: `Order ${o.id}\n${statusLabel(o.status)} (${eta})`,
        style: TOOLTIP_STYLE,
      }
    }

    if (layerId === 'stores' || layerId === 'store-labels' || layerId === 'store-queues') {
      const s = info.object as MergedStore
      const alerts = Array.isArray(s.stock_alerts)
        ? s.stock_alerts.length
        : s.stock_alerts
      return {
        text: `${s.name}\nQueue ${s.queue}, waiting ${s.riders_waiting}, alerts ${alerts}`,
        style: TOOLTIP_STYLE,
      }
    }

    if (layerId === 'flood-spots') {
      const f = info.object as FloodSpot
      return {
        text: `${f.name}\nFlood zone (${f.radius_m} m)`,
        style: TOOLTIP_STYLE,
      }
    }

    return null
  }, [])

  const layers = useMemo(
    () => [
      new ScatterplotLayer<FloodSpot>({
        id: 'flood-spots',
        data: floodSpots,
        pickable: true,
        stroked: true,
        filled: true,
        radiusUnits: 'meters',
        lineWidthUnits: 'pixels',
        getPosition: (d) => [d.lon, d.lat],
        getRadius: (d) => d.radius_m,
        getFillColor: RGBA.amberFill,
        getLineColor: RGBA.amberStroke,
        getLineWidth: 1,
      }),
      new PathLayer<RiderTrail>({
        id: 'baseline-trails',
        data: baselineTrails,
        visible: showBaseline,
        pickable: false,
        widthUnits: 'pixels',
        getWidth: 3,
        capRounded: true,
        jointRounded: true,
        opacity: 0.15,
        getPath: (d) => d.path,
        getColor: (d) => trailColors(d.path.length, GHOST_RGB),
      }),
      new PathLayer<RiderTrail>({
        id: 'rushless-trails',
        data: rushlessTrails,
        visible: showRushLess,
        pickable: false,
        widthUnits: 'pixels',
        getWidth: 3,
        capRounded: true,
        jointRounded: true,
        opacity: 0.35,
        getPath: (d) => d.path,
        getColor: (d) => trailColors(d.path.length, TEAL_RGB),
      }),
      new PathLayer<RiderRoute>({
        id: 'baseline-routes',
        data: baselineRoutes,
        visible: showBaseline,
        pickable: false,
        widthUnits: 'pixels',
        getWidth: 1.5,
        capRounded: true,
        jointRounded: true,
        getPath: (d) => d.path,
        getColor: RGBA.routeGhost,
      }),
      new PathLayer<RiderRoute>({
        id: 'rushless-routes',
        data: rushlessRoutes,
        visible: showRushLess,
        pickable: false,
        widthUnits: 'pixels',
        getWidth: (d: RiderRoute) => (d.task === 'drop' ? 3 : 2),
        capRounded: true,
        jointRounded: true,
        getPath: (d: RiderRoute) => d.path,
        getColor: (d: RiderRoute) => (d.task === 'drop' ? RGBA.routeDrop : d.task === 'store' ? RGBA.routeStore : RGBA.routeMove),
        // dashed = riding empty (to a store, or repositioning); solid = carrying orders
        getDashArray: (d: RiderRoute) => (d.task === 'drop' ? [0, 0] : [4, 3]),
        dashJustified: true,
        extensions: [new PathStyleExtension({ dash: true })],
      } as never),
      new ScatterplotLayer<LiveOrder>({
        id: 'orders',
        data: orders,
        visible: showRushLess,
        pickable: true,
        autoHighlight: true,
        stroked: true,
        filled: true,
        radiusUnits: 'pixels',
        lineWidthUnits: 'pixels',
        getPosition: (d) => [d.lon, d.lat],
        getRadius: 4.5,
        getFillColor: (d) => orderFillColor(d.status),
        getLineColor: (d) => orderStrokeColor(d.status),
        getLineWidth: 1.5,
      }),
      new ScatterplotLayer<LiveRider>({
        id: 'baseline-riders',
        data: baselineRiders,
        visible: showBaseline,
        pickable: false,
        stroked: false,
        filled: true,
        radiusUnits: 'pixels',
        getPosition: (d) => [d.lon, d.lat],
        getRadius: 6,
        getFillColor: RGBA.ghostFill,
        transitions: riderTransitions,
      }),
      new ScatterplotLayer<LiveRider>({
        id: 'rushless-riders',
        data: rushlessRiders,
        visible: showRushLess,
        pickable: true,
        autoHighlight: true,
        stroked: true,
        filled: true,
        radiusUnits: 'pixels',
        lineWidthUnits: 'pixels',
        getPosition: (d) => [d.lon, d.lat],
        getRadius: 7,
        getFillColor: (d) => riderFillColor(d.status),
        getLineColor: RGBA.white,
        getLineWidth: 1.5,
        transitions: riderTransitions,
      }),
      new ScatterplotLayer<MergedStore>({
        id: 'stores',
        data: stores,
        pickable: true,
        stroked: true,
        filled: true,
        radiusUnits: 'pixels',
        lineWidthUnits: 'pixels',
        getPosition: (d) => [d.lon, d.lat],
        getRadius: 9,
        getFillColor: RGBA.ink,
        getLineColor: RGBA.white,
        getLineWidth: 2.5,
      }),
      new TextLayer<MergedStore>({
        id: 'store-labels',
        data: stores,
        pickable: true,
        characterSet: 'auto',
        fontFamily: "'Instrument Sans Variable', system-ui, sans-serif",
        fontWeight: 600,
        sizeUnits: 'pixels',
        getPosition: (d) => [d.lon, d.lat],
        getText: (d) => d.name,
        getColor: RGBA.ink,
        getSize: 12,
        getTextAnchor: 'middle',
        getAlignmentBaseline: 'bottom',
        getPixelOffset: [0, -14],
        background: true,
        getBackgroundColor: RGBA.whiteSoft,
        getBorderColor: RGBA.line,
        getBorderWidth: 1,
        backgroundPadding: [6, 3],
        backgroundBorderRadius: 4,
      }),
      new TextLayer<MergedStore>({
        id: 'store-queues',
        data: stores,
        pickable: true,
        characterSet: 'auto',
        fontFamily: "'Instrument Sans Variable', system-ui, sans-serif",
        fontWeight: 600,
        sizeUnits: 'pixels',
        getPosition: (d) => [d.lon, d.lat],
        getText: (d) => `Queue ${d.queue}`,
        getColor: (d) => (d.queue > 6 ? RGBA.amberBadgeText : RGBA.slate),
        getSize: 11,
        getTextAnchor: 'middle',
        getAlignmentBaseline: 'bottom',
        getPixelOffset: [0, -38],
        background: true,
        getBackgroundColor: (d) =>
          d.queue > 6 ? RGBA.amberBadgeBg : RGBA.whiteSoft,
        getBorderColor: (d) =>
          d.queue > 6 ? RGBA.amberBadgeBorder : RGBA.line,
        getBorderWidth: 1,
        backgroundPadding: [5, 2],
        backgroundBorderRadius: 4,
      }),
    ],
    [
      floodSpots,
      baselineTrails,
      rushlessTrails,
      rushlessRoutes,
      baselineRoutes,
      orders,
      baselineRiders,
      rushlessRiders,
      stores,
      showRushLess,
      showBaseline,
      riderTransitions,
    ],
  )

  return (
    <div className="relative h-full w-full">
      <DeckGL
        initialViewState={INITIAL_VIEW_STATE}
        controller={true}
        layers={layers}
        onClick={handleClick}
        getTooltip={getTooltip}
        getCursor={({ isHovering }) => (isHovering ? 'pointer' : 'grab')}
      >
        <Map workerUrl={workerUrl} reuseMaps mapStyle={MAP_STYLE}
          onError={() => setMapError(true)} onLoad={() => setMapError(false)} />
      </DeckGL>
      {mapError && (
        <p role="status" className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 rounded-panel bg-paper px-3 py-2 text-center text-xs text-slate shadow-soft">
          Some map tiles are unavailable. Dispatch data is still live.
        </p>
      )}
    </div>
  )
}
