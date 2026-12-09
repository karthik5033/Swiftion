import { useCallback, useMemo } from 'react'
import { useReducedMotion } from 'framer-motion'
import DeckGL from '@deck.gl/react'
import { LineLayer, PathLayer, ScatterplotLayer, TextLayer } from '@deck.gl/layers'
import type { PickingInfo } from '@deck.gl/core'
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
  type DeliveryLink,
  type MergedStore,
  type RiderTrail,
  type SelectedEntity,
} from './live-utils'

export interface LiveMapProps {
  floodSpots: FloodSpot[]
  stores: MergedStore[]
  orders: LiveOrder[]
  swiftionRiders: LiveRider[]
  baselineRiders: LiveRider[]
  swiftionTrails?: RiderTrail[]
  baselineTrails?: RiderTrail[]
  deliveryLinks?: DeliveryLink[]
  showSwiftion: boolean
  showBaseline: boolean
  onSelectEntity: (entity: SelectedEntity) => void
}

const TOOLTIP_STYLE: Partial<CSSStyleDeclaration> = {
  backgroundColor: '#FFFFFF',
  color: '#1A1D21',
  border: '1px solid #E3E5E1',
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
  swiftionRiders,
  baselineRiders,
  swiftionTrails = [],
  baselineTrails = [],
  deliveryLinks = [],
  showSwiftion,
  showBaseline,
  onSelectEntity,
}: LiveMapProps) {
  const reducedMotion = useReducedMotion()
  const riderTransitions = useMemo(
    () => (reducedMotion ? undefined : { getPosition: 300 }),
    [reducedMotion],
  )

  const handleClick = useCallback(
    (info: PickingInfo) => {
      if (!info.picked || !info.object) return
      if (info.layer?.id === 'swiftion-riders') {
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

    if (layerId === 'swiftion-riders') {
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
        id: 'swiftion-trails',
        data: swiftionTrails,
        visible: showSwiftion,
        pickable: false,
        widthUnits: 'pixels',
        getWidth: 3,
        capRounded: true,
        jointRounded: true,
        opacity: 0.35,
        getPath: (d) => d.path,
        getColor: (d) => trailColors(d.path.length, TEAL_RGB),
      }),
      new LineLayer<DeliveryLink>({
        id: 'delivering-links',
        data: deliveryLinks,
        visible: showSwiftion,
        pickable: false,
        widthUnits: 'pixels',
        getWidth: 1.5,
        getSourcePosition: (d) => d.from,
        getTargetPosition: (d) => d.to,
        getColor: RGBA.deliveringLine,
      }),
      new ScatterplotLayer<LiveOrder>({
        id: 'orders',
        data: orders,
        visible: showSwiftion,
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
        id: 'swiftion-riders',
        data: swiftionRiders,
        visible: showSwiftion,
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
      swiftionTrails,
      deliveryLinks,
      orders,
      baselineRiders,
      swiftionRiders,
      stores,
      showSwiftion,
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
        <Map reuseMaps mapStyle={MAP_STYLE} />
      </DeckGL>
    </div>
  )
}
