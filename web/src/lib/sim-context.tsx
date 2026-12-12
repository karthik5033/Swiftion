import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

import type { CopilotPlan } from './types'

const PREFS_KEY = 'rushless:prefs'
const SCENARIO_KEY = 'rushless.scenario'
const SEED_KEY = 'rushless.seed'
const DEFAULT_SCENARIO = 'monsoon_evening'
const DEFAULT_SEED = 7

interface StoredPrefs {
  scenario?: unknown
  seed?: unknown
}

interface SimContextValue {
  plan: CopilotPlan | null
  setPlan: (plan: CopilotPlan | null) => void
  scenario: string
  seed: number
  setScenario: (scenario: string) => void
  setSeed: (seed: number) => void
}

const SimContext = createContext<SimContextValue | null>(null)

function readPrefs(): StoredPrefs | null {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as StoredPrefs) : null
  } catch {
    return null
  }
}

// Last-used scenario/seed win; saved preferences are the default for a fresh session.
function readStoredScenario(): string {
  try {
    const last = window.localStorage.getItem(SCENARIO_KEY)
    if (last) return last
  } catch {
    // storage unavailable: fall through to defaults
  }
  const prefs = readPrefs()
  return typeof prefs?.scenario === 'string' && prefs.scenario.trim() ? prefs.scenario : DEFAULT_SCENARIO
}

function readStoredSeed(): number {
  let raw: unknown = null
  try {
    raw = window.localStorage.getItem(SEED_KEY)
  } catch {
    // storage unavailable: fall through to defaults
  }
  const parsed = Number.parseInt(String(raw ?? readPrefs()?.seed ?? ''), 10)
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 1_000_000 ? parsed : DEFAULT_SEED
}

export function SimProvider({ children }: { children: ReactNode }) {
  const [plan, setPlan] = useState<CopilotPlan | null>(null)
  const [scenario, setScenarioState] = useState<string>(readStoredScenario)
  const [seed, setSeedState] = useState<number>(readStoredSeed)

  const setScenario = useCallback((next: string) => {
    const value = next || DEFAULT_SCENARIO
    setPlan(null)
    setScenarioState(value)
    try {
      window.localStorage.setItem(SCENARIO_KEY, value)
    } catch {
      // ignore storage quota errors
    }
  }, [])

  const setSeed = useCallback((next: number) => {
    const normalized = Number.isFinite(next) && next > 0 ? Math.min(1_000_000, Math.floor(next)) : DEFAULT_SEED
    setPlan(null)
    setSeedState(normalized)
    try {
      window.localStorage.setItem(SEED_KEY, String(normalized))
    } catch {
      // ignore storage quota errors
    }
  }, [])

  return (
    <SimContext.Provider value={{ scenario, seed, setScenario, setSeed, plan, setPlan }}>
      {children}
    </SimContext.Provider>
  )
}

export function useSim(): SimContextValue {
  const ctx = useContext(SimContext)
  if (!ctx) {
    throw new Error('useSim must be used within SimProvider')
  }
  return ctx
}
