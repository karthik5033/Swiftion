import type { Color, MapViewState } from '@deck.gl/core'
import type {
  ChaosKind,
  LiveOrder,
  LiveRider,
  LiveStore,
  MetaStore,
} from '../../lib/types'
import type { BadgeTone } from '../ui'

export const MAX_TRAIL_FRAMES = 12
export const SCENARIO_WINDOW_MINUTES = 225 // 17:30 to 21:15
export const SCENARIO_WINDOW_SECONDS = SCENARIO_WINDOW_MINUTES * 60
const STORE_MATCH_DEG_SQ = 0.0008 * 0.0008

export const TEAL_RGB: readonly [number, number, number] = [92, 116, 64]
export const GHOST_RGB: readonly [number, number, number] = [176, 176, 170]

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
  index: number
  minute: number
  id: string
  kind: ChaosKind
  message: string
}

export interface MergedStore extends LiveStore {
  name: string
}

export interface RiderTrail {
  id: string
  path: [number, number][]
}

export interface RiderRoute {
  id: string
  task: 'store' | 'drop' | 'move'
  /** [lon, lat] points from the rider's current position to the end of the leg */
  path: [number, number][]
}

/** Road polylines per rider, keyed by rider id; the server sends each leg's polyline once. */
export type RouteCache = Map<string, { leg: number; path: [number, number][] }>

export type RiderPositionHistory = Record<string, [number, number][]>
export type RiderLastStoreMap = Record<string, string>

export const RGBA = {
  ink: [29, 30, 32, 255] as Color,
  white: [255, 255, 255, 255] as Color,
  whiteSoft: [255, 255, 255, 235] as Color,
  line: [227, 229, 225, 255] as Color,
  slate: [91, 98, 107, 255] as Color,
  faint: [141, 147, 154, 220] as Color,
  teal: [92, 116, 64, 255] as Color,
  tealIdle: [92, 116, 64, 130] as Color,
  tealSoft: [227, 241, 239, 255] as Color,
  deliveringLine: [92, 116, 64, 150] as Color,
  // road routes still ahead of each rider, by job
  routeDrop: [92, 116, 64, 235] as Color,
  routeStore: [92, 116, 64, 120] as Color,
  routeMove: [120, 128, 136, 150] as Color,
  routeGhost: [150, 150, 144, 110] as Color,
  amberFill: [183, 121, 31, 38] as Color, // 15% opacity
  amberStroke: [183, 121, 31, 110] as Color,
  amberBadgeBg: [253, 244, 230, 245] as Color,
  amberBadgeBorder: [183, 121, 31, 220] as Color,
  amberBadgeText: [146, 91, 14, 255] as Color,
  ghostFill: [176, 176, 170, 115] as Color, // #A7ADB3 at 45% opacity
  offline: [176, 176, 170, 130] as Color,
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
    name: names.get(s.id) ?? (s.id.startsWith('CART') ? `E-cart ${s.id.slice(4)}` : s.id),
  }))
}

function distSq(latA: number, lonA: number, latB: number, lonB: number): number {
  const dLat = latA - latB
  const dLon = lonA - lonB
  return dLat * dLat + dLon * dLon
}

/** Append current rider positions, keeping at most `maxFrames` per rider. */
export function updatePositionHistory(
  prev: RiderPositionHistory,
  riders: LiveRider[],
  maxFrames = MAX_TRAIL_FRAMES,
): RiderPositionHistory {
  const next: RiderPositionHistory = {}
  for (const rider of riders) {
    const existing = prev[rider.id] ?? []
    next[rider.id] = [...existing, [rider.lon, rider.lat] as [number, number]].slice(
      -maxFrames,
    )
  }
  return next
}

/** Build path trails for riders that have moved across recent frames. */
export function buildRiderTrails(
  history: RiderPositionHistory,
  riders: LiveRider[],
): RiderTrail[] {
  const trails: RiderTrail[] = []
  for (const rider of riders) {
    const path = history[rider.id]
    if (!path || path.length < 2) continue
    const [startLon, startLat] = path[0]
    const moved = path.some(([lon, lat]) => lon !== startLon || lat !== startLat)
    if (moved) {
      trails.push({ id: rider.id, path })
    }
  }
  return trails
}

/** Build per-vertex fading RGBA colors from oldest point to newest point. */
export function trailColors(
  length: number,
  rgb: readonly [number, number, number],
): Color[] {
  if (length <= 1) return [[rgb[0], rgb[1], rgb[2], 255]]
  const colors: Color[] = []
  for (let i = 0; i < length; i += 1) {
    const alpha = Math.round(25 + (i / (length - 1)) * 230)
    colors.push([rgb[0], rgb[1], rgb[2], alpha])
  }
  return colors
}

/** Track the store each rider most recently visited so delivering riders can match out orders. */
export function updateRiderLastStores(
  prev: RiderLastStoreMap,
  riders: LiveRider[],
  stores: LiveStore[],
): RiderLastStoreMap {
  if (stores.length === 0) return prev
  const next: RiderLastStoreMap = {}

  for (const rider of riders) {
    let matchedStore: string | undefined
    let bestDist = STORE_MATCH_DEG_SQ

    for (const store of stores) {
      const d = distSq(rider.lat, rider.lon, store.lat, store.lon)
      if (d <= bestDist) {
        bestDist = d
        matchedStore = store.id
      }
    }

    if (matchedStore) {
      next[rider.id] = matchedStore
    } else if (rider.status === 'delivering' && prev[rider.id]) {
      next[rider.id] = prev[rider.id]
    }
  }

  return next
}

/** Remember each rider's road polyline for the leg it is on. */
export function updateRouteCache(cache: RouteCache, riders: LiveRider[]) {
  for (const r of riders) {
    if (r.leg == null) {
      cache.delete(r.id)
    } else if (r.route) {
      cache.set(r.id, { leg: r.leg, path: r.route.map(([lat, lon]) => [lon, lat] as [number, number]) })
    }
  }
}

/** The part of each rider's road route still ahead of them. */
export function remainingRoutes(riders: LiveRider[], cache: RouteCache): RiderRoute[] {
  const out: RiderRoute[] = []
  for (const r of riders) {
    if (r.task !== 'store' && r.task !== 'drop' && r.task !== 'move') continue
    const c = cache.get(r.id)
    if (!c || c.leg !== r.leg || c.path.length < 2) continue
    let best = 0
    let bestD = Infinity
    for (let i = 0; i < c.path.length; i += 1) {
      const d = distSq(r.lat, r.lon, c.path[i][1], c.path[i][0])
      if (d < bestD) {
        bestD = d
        best = i
      }
    }
    const ahead = c.path.slice(best + 1)
    if (ahead.length === 0) continue
    out.push({ id: r.id, task: r.task, path: [[r.lon, r.lat], ...ahead] })
  }
  return out
}
