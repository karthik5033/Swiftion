import { useEffect, useState } from 'react'

export interface Agg {
  mean: number
  std: number
}
export interface FleetStats {
  avg_min: Agg
  p90_min: Agg
  on_time_pct: Agg
  cost_per_order: Agg
  cancelled: Agg
  orders: Agg
  eta_mae: Agg
  coverage: Agg
  decision_ms: Agg
}
export interface Check {
  faster_pct: number
  on_time_gain_pct: number
  on_time_gain_pts: number
  cost_change_pct: number
  meets_brief: boolean
}
export interface ScenarioResult {
  name: string
  baseline: FleetStats
  rushless: FleetStats & { max_tick_ms: { max: number } }
  check: Check
}
export interface AblationStep {
  lever: string
  avg_min: number
  on_time_pct: number
}
export interface ResultsFile {
  generated: string
  seed_hash: string
  seeds: number[]
  fleet: { riders: number; stores: number; e_carts: number }
  scenarios: Record<string, ScenarioResult>
  ablation: Record<string, AblationStep[]>
  full_day: { baseline: FleetStats; rushless: FleetStats; check: Check }
  stress: {
    burst_orders: number
    peak_open_orders: number
    dispatch_tick_ms: { mean: number; max: number }
    checkout_decision_ms: { mean: number; max: number }
  }
  summary: {
    scenarios_meeting_brief: number
    scenarios: number
    mean_faster_pct: number
    mean_on_time_gain_pts: number
    cost_never_higher: boolean
    pooled_eta_mae: number
    mean_coverage: number
    max_dispatch_tick_ms: number
  }
  copilot_example?: {
    question: string
    changes: string[]
    baseline: Record<string, number>
    rushless: Record<string, number>
    recommended: string
    tokens: { json: number; toon: number; saved_pct: number }
  } | null
  eta?: { test_mae_min: number; test_coverage_pct: number } | null
  forecast?: { models: Record<string, { mae: number }>; winner: string } | null
}

let cached: Promise<ResultsFile | null> | null = null

export function loadResults(): Promise<ResultsFile | null> {
  if (!cached) {
    cached = fetch('/api/results')
      .then((r) => (r.ok ? (r.json() as Promise<ResultsFile>) : null))
      .catch(() => null)
  }
  return cached
}

/** The 10-seed evaluation, fetched once per page load (null while loading or if unavailable). */
export function useResults(): ResultsFile | null {
  const [res, setRes] = useState<ResultsFile | null>(null)
  useEffect(() => {
    let alive = true
    loadResults().then((r) => alive && setRes(r))
    return () => {
      alive = false
    }
  }, [])
  return res
}

/** Minutes a lever saved in a scenario's cumulative ablation (positive = faster). */
export function leverSaving(res: ResultsFile | null, scenario: string, lever: string): number | null {
  const steps = res?.ablation?.[scenario]
  if (!steps) return null
  const i = steps.findIndex((s) => s.lever === lever)
  if (i <= 0) return null
  return Math.round((steps[i - 1].avg_min - steps[i].avg_min) * 10) / 10
}

export const fmtMin = (n: number | null | undefined) => (n == null ? '\u2014' : `${n.toFixed(1)} min`)
