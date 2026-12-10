import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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

type ScenarioPreview =
  | {
      status: 'ready'
      baselineAvg: number
      swiftionAvg: number
      avgPct: number
    }
  | {
      status: 'error'
    }

function previewCacheKey(scenarioId: string, seed: number): string {
  return `${scenarioId}:${seed}`
}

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
  const { scenario, seed, setScenario } = useSim()

  const [scenarios, setScenarios] = useState<ScenarioItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [previews, setPreviews] = useState<Record<string, ScenarioPreview>>({})
  const previewsRef = useRef<Record<string, ScenarioPreview>>({})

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

  useEffect(() => {
    if (scenarios.length === 0) return

    let cancelled = false

    const fetchPreviewsSequentially = async () => {
      for (const item of scenarios) {
        if (cancelled) return
        const key = previewCacheKey(item.id, seed)
        if (previewsRef.current[key]) continue

        try {
          const res = await api.simCompare({ scenario: item.id, seed })
          if (cancelled) return
          const baselineAvg = res.baseline?.kpi?.avg_min
          const swiftionAvg = res.swiftion?.kpi?.avg_min
          const avgPct = res.delta?.avg_pct
          const entry: ScenarioPreview =
            Number.isFinite(baselineAvg) &&
            Number.isFinite(swiftionAvg) &&
            Number.isFinite(avgPct)
              ? {
                  status: 'ready',
                  baselineAvg,
                  swiftionAvg,
                  avgPct,
                }
              : { status: 'error' }

          setPreviews((prev) => {
            const next = { ...prev, [key]: entry }
            previewsRef.current = next
            return next
          })
        } catch {
          if (cancelled) return
          const entry: ScenarioPreview = { status: 'error' }
          setPreviews((prev) => {
            const next = { ...prev, [key]: entry }
            previewsRef.current = next
            return next
          })
        }
      }
    }

    const rafId = window.requestAnimationFrame(() => {
      if (!cancelled) {
        void fetchPreviewsSequentially()
      }
    })

    return () => {
      cancelled = true
      window.cancelAnimationFrame(rafId)
    }
  }, [scenarios, seed])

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
          Select a stress scenario for the workspace and benchmark Swiftion across multiple deterministic seeds.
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
              const preview = previews[previewCacheKey(item.id, seed)]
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
                    {!preview ? (
                      <Skeleton className="mt-1 h-4 w-36" />
                    ) : preview.status === 'ready' ? (
                      <span className="tnum flex items-center gap-2 pt-0.5 text-xs text-slate">
                        <span>
                          {preview.baselineAvg.toFixed(1)} → {preview.swiftionAvg.toFixed(1)} min
                        </span>
                        <span
                          className={clsx(
                            'font-medium',
                            preview.avgPct < 0 ? 'text-teal' : 'text-slate',
                          )}
                        >
                          {formatPctDelta(preview.avgPct)}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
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
