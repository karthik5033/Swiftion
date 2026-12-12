export type Fleet = 'baseline' | 'rushless'

export type UserRole = 'Ops manager' | 'Store lead' | 'Analyst'

export interface User {
  name: string
  email: string
  role: UserRole | string
}

export interface LoginRequest {
  name: string
  email: string
  role: string
}

export interface LoginResponse {
  token: string
  user: User
}

export interface MetaStore {
  id: string
  name: string
  lat: number
  lon: number
}

export interface FloodSpot {
  name: string
  lat: number
  lon: number
  radius_m: number
}

export interface Lever {
  id: string
  name: string
  description: string
}

export interface MetaResponse {
  stores: MetaStore[]
  zone: {
    bbox: [number, number, number, number] | number[] | Record<string, number>
  }
  flood_spots: FloodSpot[]
  levers: Lever[]
}

export interface ScenarioItem {
  id: string
  name: string
  description: string
  tags: string[]
}

export interface KpiMetrics {
  avg_min: number
  p90_min: number
  on_time_pct: number
  cost_per_order: number
  breaches: number
  orders: number
  delivered: number
  cancelled: number
  utilisation: number
  gini: number
  eta_mae: number
  coverage: number
  decision_ms: number
}

export interface TimelinePoint {
  minute: number
  avg_min: number
  on_time_pct: number
  active_orders: number
}

export interface HistBucket {
  bucket_min: number
  count: number
}

export interface SimRunRequest {
  scenario: string
  seed: number
  fleet: Fleet
  levers?: string[]
}

export interface SimRunResult {
  kpi: KpiMetrics
  timeline: TimelinePoint[]
  hist: HistBucket[]
}

export interface SimCompareRequest {
  scenario: string
  seed: number
}

export interface SimCompareDelta {
  avg_pct: number
  p90_pct: number
  on_time_pts: number
  cost_pct: number
}

export interface SimCompareResult {
  baseline: SimRunResult
  rushless: SimRunResult
  delta: SimCompareDelta
}

export interface AblationStep {
  lever: string
  avg_min: number
}

export interface AblationResult {
  steps: AblationStep[]
}

export interface JudgeRequest {
  fresh?: boolean
  scenario: string
  seeds: number
}

export interface JudgeRow {
  seed: number
  baseline_avg: number
  rushless_avg: number
  baseline_on_time: number
  rushless_on_time: number
}

export interface JudgeStatSummary {
  baseline_avg: number
  rushless_avg: number
  baseline_on_time: number
  rushless_on_time: number
}

export interface JudgeResult {
  source: 'live' | 'precomputed'
  rows: JudgeRow[]
  mean: JudgeStatSummary
  std: JudgeStatSummary
  seed_hash: string
}

export type CheckoutProduct = 'milk' | 'bread' | 'eggs' | 'tomato' | 'coffee'

export interface EtaQuoteRequest {
  lat: number
  lon: number
  items: CheckoutProduct[]
  seed: number
  gate_meet: boolean
  green_slot: boolean
  scenario: string
}

export interface EtaQuoteResponse {
  scenario: string
  seed: number
  steps: { label: string; minute: number; detail: string }[]
  store: string
  eta_lo: number
  eta_hi: number
  coverage: number
  explanation: string
}

export interface RiderSummary {
  breaks: number
  max_speed: number
  id: string
  status: string
  fatigue: number
  orders_done: number
  km: number
  hours: number
  fairness: number
  last_decision: string
}

export interface StoreSummary {
  id: string
  name: string
  queue: number
  peak_queue: number
  avg_queue: number
  pickers: number | null
  mobile: boolean
  stock_alerts: string[]
  riders_waiting: number
  orders_today: number
}

export interface DecisionDetail {
  order_id: string
  store: string
  rider: string
  reasons: string[]
}

export interface CopilotRequest {
  message: string
  scenario: string
  seed?: number
  /** recent turns so the copilot can follow the conversation */
  history?: { role: 'user' | 'assistant'; text: string }[]
}

export interface CopilotPolicy {
  policy: string
  on_time_pct: number
  avg_min: number
  cost_per_order: number
  cancelled: number
}

export interface Playback {
  policy: 'adaptive' | 'batch' | 'gate'
  overrides: Record<string, unknown>
}

export interface CopilotPlan {
  scenario: string
  seed: number
  playback: Playback
  changes: string[]
  policies?: CopilotPolicy[]
  recommended?: string
}

export interface CopilotTokens {
  json: number
  toon: number
  saved_pct: number
}

export interface CopilotResponse {
  reply: string
  plan?: CopilotPlan
  result?: {
    baseline_kpi: KpiMetrics
    plan_kpi: KpiMetrics
  }
  tokens: CopilotTokens
  engine?: string
  trace?: { tool: string; args: unknown }[]
}

export interface LiveRider {
  orders_done?: number
  km?: number
  last_decision?: string
  breaks?: number
  max_speed?: number
  id: string
  lat: number
  lon: number
  status: string
  fatigue: number
  /** current stop: heading to a store, dropping an order, repositioning, or on a break */
  task?: 'store' | 'drop' | 'move' | 'break' | null
  /** orders this rider is carrying or about to pick up */
  orders?: string[]
  /** id of the current road leg; `route` is sent once per leg as [lat, lon] points */
  leg?: number | null
  route?: [number, number][]
}

export interface LiveDecision {
  t: number
  rider: string
  text: string
}

export interface LiveOrder {
  reasons?: string[]
  id: string
  lat: number
  lon: number
  status: string
  store: string
  /** rider the order is assigned to, if any */
  rider?: string | null
  eta_lo: number
  eta_hi: number
}

export interface LiveStore {
  id: string
  lat: number
  lon: number
  queue: number
  riders_waiting: number
  stock_alerts: number | string[]
}

export interface LiveKpi {
  avg_min: number
  p90_min: number
  on_time_pct: number
  cost_per_order: number
  breaches: number
  decision_ms: number
  tokens_saved_pct: number
}

export interface LiveTick {
  t: number
  fleet: Fleet
  riders: LiveRider[]
  orders: LiveOrder[]
  stores: LiveStore[]
  kpi: LiveKpi
  events?: LiveDecision[]
  applied?: { index: number; t: number }[]
}

export type ChaosKind = 'monsoon' | 'riders_off' | 'stockout' | 'match'

export interface ChaosCommand {
  chaos: ChaosKind
}
