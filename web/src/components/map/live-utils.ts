import type { Color, MapViewState } from '@deck.gl/core'
import type {
  ChaosKind,
  LiveOrder,
  LiveRider,
  LiveStore,
  MetaStore,
} from '../../lib/types'
import type { BadgeTone } from '../ui'

export const MAP_STYLE =
  'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json'

export const INITIAL_VIEW_STATE: MapViewState = {
  latitude: 12.92,
  longitude: 77.63,
  zoom: 13.2,
  pitch: 35,
  bearing: 0,
}

export const SPEED_OPTIONS = [
  { value: '2', label: '2x' },
  { value: '4', label: '4x' },
  { value: '8', label: '8x' },
]

export type SelectedEntity =
  | { kind: 'rider'; rider: LiveRider }
  | { kind: 'order'; order: LiveOrder }

export interface ChaosEvent {
  id: string
  kind: ChaosKind
  message: string
}

export interface MergedStore extends LiveStore {
  name: string
}

export const RGBA = {
  ink: [26, 29, 33, 255] as Color,
  white: [255, 255, 255, 255] as Color,
  whiteSoft: [255, 255, 255, 235] as Color,
  line: [227, 229, 225, 255] as Color,
  slate: [91, 98, 107, 255] as Color,
  faint: [141, 147, 154, 220] as Color,
  teal: [15, 110, 104, 255] as Color,
  tealIdle: [15, 110, 104, 130] as Color,
  tealSoft: [227, 241, 239, 255] as Color,
  amberFill: [183, 121, 31, 38] as Color, // 15% opacity
  amberStroke: [183, 121, 31, 110] as Color,
  ghostFill: [167, 173, 179, 115] as Color, // #A7ADB3 at 45% opacity
  offline: [167, 173, 179, 130] as Color,
  breakAmber: [183, 121, 31, 210] as Color,
}

/** Format simulation elapsed seconds relative to 17:30 start. */
export function formatSimClock(tSeconds: number): {
  clock: string
  elapsedMin: number
} {
  const safeSeconds = Math.max(0, Math.round(tSeconds))
  const elapsedMin = Math.floor(safeSeconds / 60)
  const totalMinutes = 17 * 60 + 30 + elapsedMin
  const hh = Math.floor(totalMinutes / 60) % 24
  const mm = totalMinutes % 60
  const clock = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
  return { clock, elapsedMin }
}

export function statusLabel(status: string): string {
  switch (status) {
    case 'to_store':
      return 'Heading to store'
    case 'at_store':
      return 'At store'
    case 'delivering':
      return 'Delivering'
    case 'repositioning':
      return 'Repositioning'
    case 'break':
      return 'On break'
    case 'offline':
      return 'Offline'
    case 'idle':
      return 'Idle'
    case 'placed':
      return 'Placed'
    case 'picking':
      return 'Picking'
    case 'ready':
      return 'Ready'
    case 'out':
      return 'Out for delivery'
    case 'delivered':
      return 'Delivered'
    case 'cancelled':
      return 'Cancelled'
    default:
      return status
  }
}

export function statusBadgeTone(status: string): BadgeTone {
  switch (status) {
    case 'delivering':
    case 'to_store':
    case 'out':
    case 'ready':
    case 'delivered':
      return 'teal'
    case 'break':
    case 'at_store':
      return 'amber'
    case 'offline':
    case 'cancelled':
      return 'rose'
    default:
      return 'neutral'
  }
}

export function orderFillColor(status: string): Color {
  if (status === 'out') return RGBA.teal
  if (status === 'ready') return RGBA.tealSoft
  return RGBA.faint
}

export function orderStrokeColor(status: string): Color {
  if (status === 'ready') return RGBA.teal
  return RGBA.whiteSoft
}

export function riderFillColor(status: string): Color {
  if (status === 'idle') return RGBA.tealIdle
  if (status === 'break') return RGBA.breakAmber
  if (status === 'offline') return RGBA.offline
  return RGBA.teal
}

export function mergeStores(
  metaStores: MetaStore[],
  liveStores: LiveStore[],
): MergedStore[] {
  const names = new Map(metaStores.map((s) => [s.id, s.name]))
  if (liveStores.length === 0) {
    return metaStores.map((s) => ({
      id: s.id,
      name: s.name,
      lat: s.lat,
      lon: s.lon,
      queue: 0,
      riders_waiting: 0,
      stock_alerts: 0,
    }))
  }
  return liveStores.map((s) => ({
    ...s,
    name: names.get(s.id) ?? (s.id === 'CART' ? 'Micro-depot e-cart' : s.id),
  }))
}
