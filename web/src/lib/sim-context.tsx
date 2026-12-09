import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

const SCENARIO_KEY = 'swiftion.scenario'
const SEED_KEY = 'swiftion.seed'
const DEFAULT_SCENARIO = 'monsoon_evening'
const DEFAULT_SEED = 7

interface SimContextValue {
  scenario: string
  seed: number
  setScenario: (scenario: string) => void
  setSeed: (seed: number) => void
}

const SimContext = createContext<SimContextValue | null>(null)

function readStoredScenario(): string {
  try {
    return window.localStorage.getItem(SCENARIO_KEY) || DEFAULT_SCENARIO
  } catch {
    return DEFAULT_SCENARIO
  }
}

function readStoredSeed(): number {
  try {
    const raw = window.localStorage.getItem(SEED_KEY)
    if (!raw) return DEFAULT_SEED
    const parsed = Number.parseInt(raw, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_SEED
  } catch {
    return DEFAULT_SEED
  }
}

export function SimProvider({ children }: { children: ReactNode }) {
  const [scenario, setScenarioState] = useState<string>(readStoredScenario)
  const [seed, setSeedState] = useState<number>(readStoredSeed)

  const setScenario = useCallback((next: string) => {
    const value = next || DEFAULT_SCENARIO
    setScenarioState(value)
    try {
      window.localStorage.setItem(SCENARIO_KEY, value)
    } catch {
      // ignore storage quota errors
    }
  }, [])

  const setSeed = useCallback((next: number) => {
    const normalized = Number.isFinite(next) && next > 0 ? Math.floor(next) : DEFAULT_SEED
    setSeedState(normalized)
    try {
      window.localStorage.setItem(SEED_KEY, String(normalized))
    } catch {
      // ignore storage quota errors
    }
  }, [])

  return (
    <SimContext.Provider value={{ scenario, seed, setScenario, setSeed }}>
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
