import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { FleetHistogram, FleetLine } from '../../components/charts'
import { Badge, Button, Card, EmptyState, Skeleton, Stat } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import { useSim } from '../../lib/sim-context'
import type { AblationStep, Lever, ScenarioItem, SimCompareResult } from '../../lib/types'
import { OverviewDifferences } from './OverviewDifferences'

interface KpiCardItem {
  label: string
  value: string | number
  unit?: string
  delta: number
  deltaSuffix: string
  lowerIsBetter: boolean
  baselineText: string
}

function formatScenarioFallback(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ')
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Card key={idx} padding="sm" className="space-y-3">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-20" />
            <Skeleton className="h-3.5 w-24" />
          </Card>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-[260px] w-full" />
        </Card>
        <Card className="space-y-4">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-[260px] w-full" />
        </Card>
      </div>
      <Card className="space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton lines={4} />
      </Card>
    </div>
  )
}

export function Overview() {
  const { scenario, seed } = useSim()
  const [runNonce, setRunNonce] = useState(0)

  const [scenarios, setScenarios] = useState<ScenarioItem[]>([])
  const [levers, setLevers] = useState<Lever[]>([])
  const [compare, setCompare] = useState<SimCompareResult | null>(null)
  const [ablationSteps, setAblationSteps] = useState<AblationStep[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.allSettled([api.scenarios(), api.meta()]).then(([scRes, metaRes]) => {
      if (!active) return
      if (scRes.status === 'fulfilled') setScenarios(scRes.value)
      if (metaRes.status === 'fulfilled') setLevers(metaRes.value.levers)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    // KPIs render as soon as the compare lands; the slower ablation fills in the lever list after
    setAblationSteps([])
    api
      .simAblation({ scenario, seed })
      .then((res) => {
        if (active) setAblationSteps(res.steps)
      })
      .catch(() => {})

    api
      .simCompare({ scenario, seed })
      .then((compareRes) => {
        if (!active) return
        setCompare(compareRes)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!active) return
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to load simulation comparison. Please try again.'
        setError(msg)
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [scenario, seed, runNonce])

  const handleRunAgain = useCallback(() => {
    setRunNonce((n) => n + 1)
  }, [])

  const activeScenario = useMemo(
    () => scenarios.find((item) => item.id === scenario),
    [scenarios, scenario],
  )

  const kpiCards = useMemo<KpiCardItem[]>(() => {
    if (!compare) return []
    const bk = compare.baseline.kpi
    const sk = compare.swiftion.kpi
    const { delta } = compare
    const cancelledDelta =
      bk.cancelled === 0
        ? sk.cancelled === 0
          ? 0
          : 100
        : Number((((sk.cancelled - bk.cancelled) / bk.cancelled) * 100).toFixed(1))

    return [
      {
        label: 'Avg delivery time',
        value: sk.avg_min.toFixed(1),
        unit: 'min',
        delta: delta.avg_pct,
        deltaSuffix: '%',
        lowerIsBetter: true,
        baselineText: `Baseline ${bk.avg_min.toFixed(1)} min`,
      },
      {
        label: 'P90',
        value: sk.p90_min.toFixed(1),
        unit: 'min',
        delta: delta.p90_pct,
        deltaSuffix: '%',
        lowerIsBetter: true,
        baselineText: `Baseline ${bk.p90_min.toFixed(1)} min`,
      },
      {
        label: 'On-time within 15 min',
        value: sk.on_time_pct.toFixed(1),
        unit: '%',
        delta: delta.on_time_pts,
        deltaSuffix: ' pts',
        lowerIsBetter: false,
        baselineText: `Baseline ${bk.on_time_pct.toFixed(1)}%`,
      },
      {
        label: 'Cost per order',
        value: `₹${sk.cost_per_order.toFixed(1)}`,
        delta: delta.cost_pct,
        deltaSuffix: '%',
        lowerIsBetter: true,
        baselineText: `Baseline ₹${bk.cost_per_order.toFixed(1)}`,
      },
      {
        label: 'Cancelled',
        value: sk.cancelled,
        unit: sk.cancelled === 1 ? 'order' : 'orders',
        delta: cancelledDelta,
        deltaSuffix: '%',
        lowerIsBetter: true,
        baselineText: `Baseline ${bk.cancelled} ${bk.cancelled === 1 ? 'order' : 'orders'}`,
      },
    ]
  }, [compare])

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">
              {activeScenario?.name ?? formatScenarioFallback(scenario)}
            </h2>
            <Badge tone="neutral" className="tnum">
              Seed {seed}
            </Badge>
          </div>
          <p className="max-w-2xl text-sm text-slate">
            {activeScenario?.description ??
              'Comparing baseline dispatch against Swiftion across the same deterministic order stream.'}
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={handleRunAgain}
          disabled={loading}
          className="min-h-[40px] self-start lg:min-h-0"
        >
          <RefreshCw
            className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
            aria-hidden="true"
          />
          <span>Run again</span>
        </Button>
      </header>

      {loading ? (
        <OverviewSkeleton />
      ) : error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
          title="Could not load simulation overview"
          description={error}
          action={
            <Button variant="primary" onClick={handleRunAgain} className="min-h-[40px] lg:min-h-0">
              Retry
            </Button>
          }
        />
      ) : compare ? (
        <>
          <section
            aria-label="Key performance comparisons"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5"
          >
            {kpiCards.map((item) => (
              <Card key={item.label} padding="sm" className="flex flex-col justify-between gap-3">
                <Stat
                  label={item.label}
                  value={item.value}
                  unit={item.unit}
                  delta={item.delta}
                  deltaSuffix={item.deltaSuffix}
                  lowerIsBetter={item.lowerIsBetter}
                />
                <p className="tnum border-t border-line pt-2 text-xs text-faint">
                  {item.baselineText}
                </p>
              </Card>
            ))}
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="min-w-0 p-4 sm:p-6">
              <div className="mb-4 space-y-1">
                <h3 className="text-base font-semibold text-ink">
                  Average delivery time over evening
                </h3>
                <p className="text-xs text-slate">
                  Rolling average across the 180-minute peak window.
                </p>
              </div>
              <FleetLine
                baseline={compare.baseline.timeline}
                swiftion={compare.swiftion.timeline}
              />
            </Card>

            <Card className="min-w-0 p-4 sm:p-6">
              <div className="mb-4 space-y-1">
                <h3 className="text-base font-semibold text-ink">
                  Delivery-time distribution
                </h3>
                <p className="text-xs text-slate">
                  Delivered orders grouped in 2-minute buckets for both fleets.
                </p>
              </div>
              <FleetHistogram
                baseline={compare.baseline.hist}
                swiftion={compare.swiftion.hist}
              />
            </Card>
          </section>

          <OverviewDifferences steps={ablationSteps} levers={levers} />
        </>
      ) : (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-slate" aria-hidden="true" />}
          title="No comparison data available"
          description="Run the simulation again to compare baseline and Swiftion on this seed."
          action={
            <Button variant="secondary" onClick={handleRunAgain} className="min-h-[40px] lg:min-h-0">
              Run again
            </Button>
          }
        />
      )}
    </div>
  )
}
