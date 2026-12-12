import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, FlaskConical } from 'lucide-react'
import clsx from 'clsx'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
  Skeleton,
} from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import { useSim } from '../../lib/sim-context'
import type { ScenarioItem } from '../../lib/types'
import { JudgeModePanel } from './JudgeModePanel'
import { useResults } from '../../lib/results'

function formatPctDelta(pct: number): string {
  const rounded = Math.round(pct)
  if (rounded === 0) return '0%'
  return rounded > 0 ? `+${rounded}%` : `${rounded}%`
}

export function Scenarios() {
  const { scenario, setScenario } = useSim()

  const [scenarios, setScenarios] = useState<ScenarioItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const results = useResults()

  const loadScenarios = useCallback(() => {
    setLoading(true)
    setError(null)
    api
      .scenarios()
      .then((items) => {
        setScenarios(items)
        setLoading(false)
      })
      .catch((err: unknown) => {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to load scenarios. Please try again.'
        setError(msg)
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    loadScenarios()
  }, [loadScenarios])

  const activeScenario = useMemo(
    () => scenarios.find((item) => item.id === scenario),
    [scenarios, scenario],
  )

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-[26px] font-normal tracking-[-0.03em] text-ink">
          Scenarios & judge mode
        </h2>
        <p className="text-sm text-slate">
          Select a stress scenario for the workspace and benchmark RushLess across multiple deterministic seeds.
        </p>
      </header>

      <section aria-label="Available scenarios">
        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Card key={idx} padding="sm" className="space-y-3">
                <Skeleton className="h-5 w-36" />
                <Skeleton lines={2} />
                <Skeleton className="h-5 w-20 rounded-full" />
              </Card>
            ))}
          </div>
        ) : error ? (
          <EmptyState
            icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
            title="Could not load scenarios"
            description={error}
            action={
              <Button variant="primary" onClick={loadScenarios} className="min-h-[40px] lg:min-h-0">
                Retry
              </Button>
            }
          />
        ) : scenarios.length === 0 ? (
          <EmptyState
            icon={<FlaskConical className="h-5 w-5" aria-hidden="true" />}
            title="No scenarios available"
            description="Unable to find any simulation scenarios right now."
            action={
              <Button variant="secondary" onClick={loadScenarios} className="min-h-[40px] lg:min-h-0">
                Retry
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {scenarios.map((item) => {
              const isActive = item.id === scenario
              const r = results?.scenarios?.[item.id]
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setScenario(item.id)}
                  className={clsx(
                    'flex h-full flex-col justify-between gap-4 rounded-panel border p-5 text-left transition-colors',
                    isActive
                      ? 'border-teal bg-teal-soft/30'
                      : 'border-line bg-paper hover:border-faint hover:bg-mist/40',
                  )}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base font-medium tracking-[-0.01em] text-ink">{item.name}</h3>
                      {isActive ? <Badge tone="teal">Active</Badge> : null}
                    </div>
                    <p className="text-sm leading-relaxed text-slate">{item.description}</p>
                    {!r ? (
                      <Skeleton className="mt-1 h-4 w-36" />
                    ) : (
                      <div className="tnum space-y-0.5 pt-1 text-xs text-slate">
                        <div className="flex items-center gap-2">
                          <span>
                            {r.baseline.avg_min.mean.toFixed(1)} → {r.rushless.avg_min.mean.toFixed(1)} min
                          </span>
                          <span className="font-medium text-teal">{formatPctDelta(-r.check.faster_pct)}</span>
                        </div>
                        <div>
                          On time {r.baseline.on_time_pct.mean.toFixed(0)}% → {r.rushless.on_time_pct.mean.toFixed(0)}%
                          <span className="text-faint"> · mean of 10 seeds</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {r?.check.meets_brief ? <Badge tone="teal">meets brief</Badge> : null}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <CustomScenario key={scenario} />

      <JudgeModePanel
        key={scenario}
        scenarioId={scenario}
        scenarioName={activeScenario?.name ?? scenario}
      />
    </div>
  )
}


function CustomScenario() {
  const { scenario, seed, setPlan } = useSim()
  const navigate = useNavigate()
  const [rain, setRain] = useState('base')
  const [absent, setAbsent] = useState(0)
  const [surge, setSurge] = useState(0)
  const [store, setStore] = useState('')
  const stores = [
    { value: '', label: 'Keep scenario stock' },
    { value: 'S1', label: 'HSR' },
    { value: 'S2', label: 'Koramangala' },
    { value: 'S3', label: 'BTM' },
    { value: 'S4', label: 'Bommanahalli' },
  ]

  const launch = () => {
    const overrides: Record<string, unknown> = {}
    const changes: string[] = []
    if (rain !== 'base') {
      overrides.rain = [30, 150]
      overrides.rain_speed = Number(rain)
      changes.push('Rain from 18:00 to 20:00 · ' + Math.round(Number(rain) * 100) + '% road speed')
    }
    if (absent) {
      overrides.riders_off_at = [30, absent]
      changes.push(absent + ' riders log off at 18:00')
    }
    if (surge) {
      overrides.surge = [90, 180, 1 + surge / 100]
      changes.push('Demand rises ' + surge + '% from 19:00')
    }
    if (store) {
      overrides.stockout = { store, skus: [0, 1, 2], from: 30 }
      changes.push(stores.find((s) => s.value === store)?.label + ' stock-out at 18:00')
    }
    setPlan({
      scenario, seed, changes, recommended: 'Custom scenario',
      playback: { policy: 'adaptive', overrides },
    })
    navigate('/app/live')
  }

  return (
    <Card className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-lg tracking-[-0.02em] text-ink">Custom scenario</h3>
        <p className="text-sm text-slate">Adjust the selected scenario for both fleets in the live room. Saved benchmarks stay unchanged.</p>
      </div>
      <div className="grid gap-4 text-sm text-ink sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Rain at 18:00" value={rain} onChange={(e) => setRain(e.target.value)}
          options={[{ value: 'base', label: 'Keep scenario weather' }, { value: '0.85', label: 'Moderate' }, { value: '0.7', label: 'Heavy' }]} />
        <Select label="Stock-out at 18:00" value={store} options={stores} onChange={(e) => setStore(e.target.value)} />
        <label>Log off at 18:00 · {absent} riders
          <input className="mt-3 block w-full accent-teal" type="range" min={0} max={20} value={absent} onChange={(e) => setAbsent(Number(e.target.value))} />
        </label>
        <label>Surge at 19:00 · {surge ? '+' + surge + '%' : 'Unchanged'}
          <input className="mt-3 block w-full accent-teal" type="range" min={0} max={75} step={5} value={surge} onChange={(e) => setSurge(Number(e.target.value))} />
        </label>
      </div>
      <Button onClick={launch} disabled={rain === 'base' && !absent && !surge && !store}>Open custom live run</Button>
    </Card>
  )
}
