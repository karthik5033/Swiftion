import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, FlaskConical } from 'lucide-react'
import clsx from 'clsx'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  type BadgeTone,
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

function tagTone(tag: string): BadgeTone {
  if (tag === 'weather' || tag === 'stress') return 'amber'
  if (tag === 'supply' || tag === 'inventory') return 'rose'
  if (tag === 'demand' || tag === 'last-100m') return 'teal'
  return 'neutral'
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
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">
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
                      <h3 className="text-base font-semibold text-ink">{item.name}</h3>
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
                    {item.tags.map((tag) => (
                      <Badge key={tag} tone={tagTone(tag)}>
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <JudgeModePanel
        scenarioId={scenario}
        scenarioName={activeScenario?.name ?? scenario}
      />
    </div>
  )
}
