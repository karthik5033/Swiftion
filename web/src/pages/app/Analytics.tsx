import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import clsx from 'clsx'
import { AblationWaterfall, FleetHistogram } from '../../components/charts'
import { Button, Card, EmptyState, Skeleton } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import { useSim } from '../../lib/sim-context'
import type {
  AblationResult,
  KpiMetrics,
  Lever,
  ScenarioItem,
  SimCompareResult,
} from '../../lib/types'
import { ScenarioSweepPanel } from './ScenarioSweepPanel'

interface KpiRowSpec {
  key: keyof KpiMetrics
  label: string
  explanation: string
  format: (value: number) => string
  formatDelta: (base: number, sw: number) => { text: string; tone: 'teal' | 'rose' | 'slate' }
}

function formatScenarioFallback(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ')
}

function deltaResult(
  diff: number,
  decimals: number,
  suffix: string,
  betterWhen: 'lower' | 'higher',
  prefix = '',
): { text: string; tone: 'teal' | 'rose' | 'slate' } {
  const rounded = Number(diff.toFixed(decimals))
  if (rounded === 0) {
    return {
      text: `${prefix}0${decimals > 0 ? `.${'0'.repeat(decimals)}` : ''}${suffix}`,
      tone: 'slate',
    }
  }
  const sign = rounded > 0 ? '+' : '-'
  const isBetter = betterWhen === 'lower' ? rounded < 0 : rounded > 0
  return {
    text: `${sign}${prefix}${Math.abs(rounded).toFixed(decimals)}${suffix}`,
    tone: isBetter ? 'teal' : 'rose',
  }
}

const KPI_ROWS: KpiRowSpec[] = [
  {
    key: 'utilisation',
    label: 'Rider utilisation',
    explanation: 'Share of active shift minutes riders spend picking up or delivering rather than waiting idle.',
    format: (v) => `${v.toFixed(1)}%`,
    formatDelta: (b, s) => deltaResult(s - b, 1, ' pts', 'higher'),
  },
  {
    key: 'gini',
    label: 'Rider fairness (Gini)',
    explanation: 'Order-count inequality across riders; 0.000 is perfectly equal and 1.000 is all on one rider.',
    format: (v) => v.toFixed(3),
    formatDelta: (b, s) => deltaResult(s - b, 3, '', 'lower'),
  },
  {
    key: 'eta_mae',
    label: 'ETA error (MAE)',
    explanation: 'Average gap in minutes between the quoted ETA and actual delivery time.',
    format: (v) => `${v.toFixed(2)} min`,
    formatDelta: (b, s) => deltaResult(s - b, 2, ' min', 'lower'),
  },
  {
    key: 'coverage',
    label: 'ETA window coverage',
    explanation: 'Share of delivered orders arriving inside their quoted ETA window.',
    format: (v) => `${v.toFixed(1)}%`,
    formatDelta: (b, s) => deltaResult(s - b, 1, ' pts', 'higher'),
  },
  {
    key: 'decision_ms',
    label: 'Dispatch decision time',
    explanation: 'Average compute time per tick to assign riders and optimize routes.',
    format: (v) => `${v.toFixed(2)} ms`,
    formatDelta: (b, s) => deltaResult(s - b, 2, ' ms', 'lower'),
  },
  {
    key: 'cancelled',
    label: 'Cancelled orders',
    explanation: 'Orders cancelled after waiting more than 35 minutes without a rider.',
    format: (v) => `${Math.round(v)}`,
    formatDelta: (b, s) => deltaResult(s - b, 0, '', 'lower'),
  },
  {
    key: 'cost_per_order',
    label: 'Cost per order',
    explanation: 'Rider pay, distance, idle wait, and micro-depot cost divided by delivered orders.',
    format: (v) => `₹${v.toFixed(1)}`,
    formatDelta: (b, s) => deltaResult(s - b, 1, '', 'lower', '₹'),
  },
]

function AnalyticsSkeleton() {
  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <Skeleton className="h-5 w-52" />
        <Skeleton className="h-[300px] w-full" />
      </Card>
      <Card className="space-y-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton lines={7} />
      </Card>
    </div>
  )
}

export function Analytics() {
  const { scenario, seed } = useSim()
  const [runNonce, setRunNonce] = useState(0)

  const [levers, setLevers] = useState<Lever[]>([])
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([])
  const [ablation, setAblation] = useState<AblationResult | null>(null)
  const [compare, setCompare] = useState<SimCompareResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.allSettled([api.meta(), api.scenarios()]).then(([metaRes, scRes]) => {
      if (!active) return
      if (metaRes.status === 'fulfilled') setLevers(metaRes.value.levers)
      if (scRes.status === 'fulfilled') setScenarios(scRes.value)
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    Promise.all([
      api.simAblation({ scenario, seed }),
      api.simCompare({ scenario, seed }),
    ])
      .then(([ablationRes, compareRes]) => {
        if (!active) return
        setAblation(ablationRes)
        setCompare(compareRes)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!active) return
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to load analytics data. Please try again.'
        setError(msg)
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [scenario, seed, runNonce])

  const handleRetry = useCallback(() => {
    setRunNonce((n) => n + 1)
  }, [])

  const activeScenarioName = useMemo(
    () => scenarios.find((item) => item.id === scenario)?.name ?? formatScenarioFallback(scenario),
    [scenarios, scenario],
  )

  const exportMetrics = () => {
    if (!compare) return
    const lines = ['scenario,seed,metric,baseline,rushless']
    for (const key of Object.keys(compare.baseline.kpi) as (keyof KpiMetrics)[]) {
      lines.push([scenario, seed, key, compare.baseline.kpi[key], compare.rushless.kpi[key]].join(','))
    }
    const file = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(file)
    link.download = 'rushless-' + scenario + '-' + seed + '.csv'
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-[26px] font-normal tracking-[-0.03em] text-ink">Analytics</h2>
          </div>
          <p className="text-sm text-slate">
            Lever ablation waterfall, baseline vs RushLess efficiency metrics, and cross-scenario sweeps.
          </p>
        </div>

        <Button variant="secondary" onClick={exportMetrics} disabled={loading || !!error || !compare}>
          Export CSV
        </Button>
        <Button variant="secondary" onClick={handleRetry} disabled={loading} className="min-h-[40px] self-start lg:min-h-0">
          <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </header>

      {loading ? (
        <AnalyticsSkeleton />
      ) : error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
          title="Could not load analytics"
          description={error}
          action={<Button variant="primary" onClick={handleRetry} className="min-h-[40px] lg:min-h-0">Retry</Button>}
        />
      ) : ablation && compare ? (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-medium text-ink">Projected cost difference per 1,000 deliveries</h3>
              <p className="text-xs text-slate">Based on simulated cost per delivered order for {activeScenarioName}, seed {seed}.</p>
            </div>
            <strong className="tnum text-xl text-ink">
              ₹{Math.round(Math.abs(compare.baseline.kpi.cost_per_order - compare.rushless.kpi.cost_per_order) * 1000).toLocaleString('en-IN')}
              {compare.baseline.kpi.cost_per_order >= compare.rushless.kpi.cost_per_order ? ' saved' : ' extra'}
            </strong>
          </Card>
          <Card className="min-w-0 p-4 sm:p-6">
            <div className="mb-4 space-y-1">
              <h3 className="text-base font-medium tracking-[-0.01em] text-ink">
                Ablation waterfall on average delivery time
              </h3>
              <p className="text-xs text-slate">
                Step-by-step impact as each RushLess operational lever is added on top of baseline dispatch.
              </p>
            </div>
            <AblationWaterfall steps={ablation.steps} levers={levers} />
          </Card>

          <Card padding="none" className="overflow-hidden">
            <div className="border-b border-line px-4 py-4 sm:px-6">
              <h3 className="text-base font-medium tracking-[-0.01em] text-ink">Operational KPI breakdown</h3>
              <p className="mt-0.5 text-xs text-slate">
                Baseline vs RushLess performance on {activeScenarioName} (seed {seed}).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-mist/60 text-xs font-medium text-slate">
                    <th scope="col" className="px-4 py-3 sm:px-6">Metric</th>
                    <th scope="col" className="px-4 py-3 text-right">Baseline</th>
                    <th scope="col" className="px-4 py-3 text-right">RushLess</th>
                    <th scope="col" className="px-4 py-3 text-right sm:px-6">Change</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {KPI_ROWS.map((row) => {
                    const baseVal = compare.baseline.kpi[row.key]
                    const swVal = compare.rushless.kpi[row.key]
                    const delta = row.formatDelta(baseVal, swVal)
                    return (
                      <tr key={row.key} className="hover:bg-mist/30">
                        <td className="px-4 py-3.5 sm:px-6">
                          <div className="font-medium text-ink">{row.label}</div>
                          <p className="mt-0.5 max-w-xl text-xs text-slate">{row.explanation}</p>
                        </td>
                        <td className="tnum px-4 py-3.5 text-right align-top text-slate">
                          {row.format(baseVal)}
                        </td>
                        <td className="tnum px-4 py-3.5 text-right align-top font-medium text-ink">
                          {row.format(swVal)}
                        </td>
                        <td
                          className={clsx(
                            'tnum px-4 py-3.5 text-right align-top font-medium sm:px-6',
                            delta.tone === 'teal'
                              ? 'text-teal'
                              : delta.tone === 'rose'
                                ? 'text-rose'
                                : 'text-slate',
                          )}
                        >
                          {delta.text}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="min-w-0 p-4 sm:p-6">
            <div className="mb-4 space-y-1">
              <h3 className="text-base font-medium tracking-[-0.01em] text-ink">Delivery-time distribution</h3>
              <p className="text-xs text-slate">
                Delivered order counts across 2-minute buckets for baseline and RushLess.
              </p>
            </div>
            <FleetHistogram baseline={compare.baseline.hist} rushless={compare.rushless.hist} />
          </Card>
        </>
      ) : (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-slate" aria-hidden="true" />}
          title="No analytics data available"
          description="Refresh to compute lever ablation and efficiency metrics for this seed."
          action={
            <Button variant="secondary" onClick={handleRetry} className="min-h-[40px] lg:min-h-0">
              Refresh
            </Button>
          }
        />
      )}

      <ScenarioSweepPanel scenarios={scenarios} seed={seed} />
    </div>
  )
}
