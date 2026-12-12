import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { Badge, Button, Card, Input, Select, useToast } from '../../components/ui'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useSim } from '../../lib/sim-context'
import type { ScenarioItem } from '../../lib/types'

interface SystemInfo {
  roads?: { source: string; cells: number; road_nodes?: number; road_edges?: number }
  solver?: { batching: string; matching: string; budget_ms: number }
  eta?: { test_mae_min: number; test_coverage_pct: number; test_mean_width_min: number; train: number } | null
  forecast?: { winner: string; models: Record<string, { mae: number }>; chronos2_ms_per_series?: number } | null
  copilot?: { llm: string | null; mcp_tools: string[] }
}

function SystemCard() {
  const [info, setInfo] = useState<SystemInfo | null>(null)
  useEffect(() => {
    let alive = true
    fetch('/api/system')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: SystemInfo | null) => alive && setInfo(d))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [])
  const fc = info?.forecast?.models
  const rows: [string, string][] = info
    ? [
        ['Road travel times', info.roads ? `${info.roads.source} (${info.roads.cells} cells${info.roads.road_edges ? `, ${info.roads.road_edges.toLocaleString()} road edges` : ''})` : 'straight-line fallback'],
        ['Batching', info.solver?.batching ?? '—'],
        ['Rider matching', info.solver?.matching ?? '—'],
        ['ETA promise', info.eta ? `LightGBM quantiles + conformal: MAE ${info.eta.test_mae_min} min, ${info.eta.test_coverage_pct}% inside window (held-out seeds)` : 'heuristic fallback'],
        ['Demand forecast', fc ? `${info.forecast?.winner === 'lightgbm' ? 'LightGBM' : info.forecast?.winner} (MAE ${fc.lightgbm?.mae.toFixed(2)} vs Chronos-2 ${fc.chronos2?.mae.toFixed(2)}, naive ${fc.naive?.mae.toFixed(2)})` : '—'],
        ['Copilot', `${info.copilot?.mcp_tools.length ?? 0} MCP tools, narration ${info.copilot?.llm ? `Ollama ${info.copilot.llm}` : 'rule-based (no local LLM found)'}`],
      ]
    : []
  return (
    <Card className="max-w-3xl">
      <div className="space-y-1">
        <h3 className="text-base font-medium tracking-[-0.01em] text-ink">Under the hood</h3>
        <p className="text-sm text-slate">What this workspace is running, read live from the backend.</p>
      </div>
      <dl className="mt-4 divide-y divide-line text-sm">
        {rows.length === 0 ? (
          <div className="py-2 text-slate">Loading…</div>
        ) : (
          rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[160px_1fr]">
              <dt className="text-slate">{k}</dt>
              <dd className="text-ink">{v}</dd>
            </div>
          ))
        )}
      </dl>
    </Card>
  )
}

const PREFS_KEY = 'rushless:prefs'
const DEFAULT_SCENARIO = 'monsoon_evening'
const DEFAULT_SEED = 7
const DEFAULT_SPEED = 4
const SPEED_OPTIONS = [2, 4, 8] as const

type PlaybackSpeed = (typeof SPEED_OPTIONS)[number]

interface WorkspacePrefs {
  scenario: string
  seed: number
  speed: PlaybackSpeed
}

const AUTH_KEYS = new Set([
  'rushless.user',
  'rushless.token',
  'rushless:auth',
  'rushless:user',
  'rushless:token',
])

const FALLBACK_SCENARIOS: ScenarioItem[] = [
  {
    id: 'normal_weekday',
    name: 'Normal weekday',
    description: 'A regular evening peak across HSR, Koramangala and BTM.',
    tags: ['baseline'],
  },
  {
    id: 'monsoon_evening',
    name: 'Monsoon evening',
    description: 'Heavy rain from 6 to 8 pm with flood spots active.',
    tags: ['weather'],
  },
  {
    id: 'rider_shortage',
    name: 'Rider shortage',
    description: 'A quarter of riders are absent for the whole evening.',
    tags: ['supply'],
  },
  {
    id: 'stockout_store2',
    name: 'Stock-out at Koramangala',
    description: 'Milk, bread and eggs run out at the Koramangala store at 6 pm.',
    tags: ['inventory'],
  },
  {
    id: 'match_night',
    name: 'Match night',
    description: 'Orders jump 70% from 7 pm when the match starts.',
    tags: ['demand'],
  },
  {
    id: 'gated_peak',
    name: 'Gated high-rise peak',
    description: '70% of orders go to gated apartment towers.',
    tags: ['last-100m'],
  },
  {
    id: 'combined_chaos',
    name: 'Combined chaos',
    description: 'Monsoon, rider shortage, a stock-out and a match surge at once.',
    tags: ['stress'],
  },
]

function formatScenarioFallback(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ')
}

function isPlaybackSpeed(value: unknown): value is PlaybackSpeed {
  return value === 2 || value === 4 || value === 8
}

function readStoredPrefs(): Partial<WorkspacePrefs> | null {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const record = parsed as Record<string, unknown>
    const out: Partial<WorkspacePrefs> = {}
    if (typeof record.scenario === 'string' && record.scenario.trim().length > 0) {
      out.scenario = record.scenario
    }
    if (
      typeof record.seed === 'number' &&
      Number.isFinite(record.seed) &&
      record.seed >= 1 &&
      record.seed <= 999
    ) {
      out.seed = Math.floor(record.seed)
    }
    if (isPlaybackSpeed(record.speed)) {
      out.speed = record.speed
    }
    return out
  } catch {
    return null
  }
}

function writeStoredPrefs(prefs: WorkspacePrefs): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // ignore storage errors
  }
}

function clearDemoStorage(): void {
  try {
    const keysToRemove: string[] = []
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (!key || AUTH_KEYS.has(key)) continue
      if (key.startsWith('rushless:') || key.startsWith('rushless.')) {
        keysToRemove.push(key)
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key)
    }
  } catch {
    // ignore storage errors
  }
}

export function Settings() {
  const { user, logout } = useAuth()
  const { scenario, seed, setScenario, setSeed } = useSim()
  const { toast } = useToast()
  const navigate = useNavigate()

  const [scenarios, setScenarios] = useState<ScenarioItem[]>(FALLBACK_SCENARIOS)
  const [initialPrefs] = useState<Partial<WorkspacePrefs> | null>(() => readStoredPrefs())
  const [prefScenario, setPrefScenario] = useState<string>(
    () => initialPrefs?.scenario ?? scenario,
  )
  const [prefSeedText, setPrefSeedText] = useState<string>(() =>
    String(initialPrefs?.seed ?? seed),
  )
  const [prefSpeed, setPrefSpeed] = useState<PlaybackSpeed>(
    () => initialPrefs?.speed ?? DEFAULT_SPEED,
  )
  const [seedError, setSeedError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    api
      .scenarios()
      .then((items) => {
        if (active && Array.isArray(items) && items.length > 0) {
          setScenarios(items)
        }
      })
      .catch(() => {
        // Keep fallback scenarios when backend is offline
      })
    return () => {
      active = false
    }
  }, [])

  const scenarioOptions = scenarios.map((item) => ({
    value: item.id,
    label: item.name,
  }))
  if (!scenarioOptions.some((opt) => opt.value === prefScenario)) {
    scenarioOptions.unshift({
      value: prefScenario,
      label: formatScenarioFallback(prefScenario),
    })
  }

  const handleSignOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const handleSavePreferences = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = prefSeedText.trim()
    const parsedSeed = /^\d+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : Number.NaN
    if (!Number.isFinite(parsedSeed) || parsedSeed < 1 || parsedSeed > 999) {
      setSeedError('Enter a seed between 1 and 999.')
      return
    }
    setSeedError(null)

    writeStoredPrefs({
      scenario: prefScenario,
      seed: parsedSeed,
      speed: prefSpeed,
    })
    setScenario(prefScenario)
    setSeed(parsedSeed)

    const label =
      scenarioOptions.find((opt) => opt.value === prefScenario)?.label ??
      formatScenarioFallback(prefScenario)
    toast({
      title: 'Preferences saved',
      description: `${label}, seed ${parsedSeed}, ${prefSpeed}x playback`,
      tone: 'teal',
    })
  }

  const handleResetDemo = () => {
    clearDemoStorage()
    setPrefScenario(DEFAULT_SCENARIO)
    setPrefSeedText(String(DEFAULT_SEED))
    setPrefSpeed(DEFAULT_SPEED)
    setSeedError(null)
    setScenario(DEFAULT_SCENARIO)
    setSeed(DEFAULT_SEED)

    toast({
      title: 'Demo reset',
      description: 'Restored Monsoon evening, seed 7.',
      tone: 'teal',
    })
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-[26px] font-normal tracking-[-0.03em] text-ink">Settings</h2>
        <p className="text-sm text-slate">
          Manage your active operator session and workspace preferences.
        </p>
      </header>

      <Card className="max-w-xl">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-medium tracking-[-0.01em] text-ink">
                {user?.name ?? 'Demo operator'}
              </h3>
              {user?.role ? <Badge tone="teal">{user.role}</Badge> : null}
            </div>
            <p className="break-all text-sm text-slate">{user?.email ?? 'No email set'}</p>
          </div>
          <Button
            variant="secondary"
            onClick={handleSignOut}
            className="min-h-[40px] self-start sm:self-auto lg:min-h-0"
          >
            Sign out
          </Button>
        </div>
      </Card>

      <Card className="max-w-xl">
        <form onSubmit={handleSavePreferences} className="space-y-5" noValidate>
          <div className="space-y-1">
            <h3 className="text-base font-medium tracking-[-0.01em] text-ink">Workspace preferences</h3>
            <p className="text-sm text-slate">
              Default scenario, seed, and playback speed persist locally across sessions.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Default scenario"
              value={prefScenario}
              onChange={(event) => setPrefScenario(event.target.value)}
              options={scenarioOptions}
            />

            <Input
              label="Default seed"
              type="number"
              min={1}
              max={999}
              value={prefSeedText}
              onChange={(event) => {
                setPrefSeedText(event.target.value)
                if (seedError) setSeedError(null)
              }}
              error={seedError ?? undefined}
              hint="Number from 1 to 999"
              className="tnum"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span id="live-speed-label" className="text-sm font-medium text-ink">
              Live playback default speed
            </span>
            <div
              role="radiogroup"
              aria-labelledby="live-speed-label"
              className="inline-flex w-fit items-center gap-1 rounded-control border border-line bg-mist p-1"
            >
              {SPEED_OPTIONS.map((option) => {
                const active = prefSpeed === option
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setPrefSpeed(option)}
                    className={clsx(
                      'tnum inline-flex min-w-[3.25rem] items-center justify-center rounded-[4px] px-3 py-1.5 text-sm font-medium transition-colors',
                      active
                        ? 'bg-paper text-ink shadow-soft'
                        : 'text-slate hover:text-ink',
                    )}
                  >
                    {option}x
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-slate">
              Stored as the default live simulation speed.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <Button type="button" variant="secondary" onClick={handleResetDemo}>
              Reset demo
            </Button>
            <Button type="submit" variant="primary">
              Save preferences
            </Button>
          </div>
        </form>
      </Card>

      <SystemCard />
    </div>
  )
}
