import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, BarChart3, Loader2, Play } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import clsx from 'clsx'
import { Badge, Button, Card, EmptyState } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import type { ScenarioItem } from '../../lib/types'
import { useResults } from '../../lib/results'

export interface ScenarioSweepPanelProps {
  scenarios: ScenarioItem[]
  seed: number
}

interface SweepRow {
  id: string
  name: string
  baselineAvg: number
  rushlessAvg: number
  improvementPct: number
}

interface SweepProgress {
  completed: number
  total: number
  currentName: string
}

interface SweepTooltipPayloadItem {
  payload?: SweepRow
}

interface SweepTooltipProps {
  active?: boolean
  payload?: readonly SweepTooltipPayloadItem[]
}

function SweepTooltip({ active, payload }: SweepTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload
  if (!row) return null

  const improved = row.improvementPct >= 0

  return (
    <div className="rounded-control border border-line bg-paper px-3 py-2 text-xs shadow-soft">
      <p className="mb-1.5 font-medium text-ink">{row.name}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate">
            <span className="h-2 w-2 rounded-sm bg-ghost" aria-hidden="true" />
            Baseline
          </span>
          <span className="tnum font-medium text-ink">{row.baselineAvg.toFixed(2)} min</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate">
            <span className="h-2 w-2 rounded-sm bg-teal" aria-hidden="true" />
            RushLess
          </span>
          <span className="tnum font-medium text-ink">{row.rushlessAvg.toFixed(2)} min</span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line pt-1">
          <span className="text-slate">Improvement</span>
          <span className={clsx('tnum font-medium', improved ? 'text-teal' : 'text-rose')}>
            {improved ? `${row.improvementPct.toFixed(1)}% faster` : `${Math.abs(row.improvementPct).toFixed(1)}% slower`}
          </span>
        </div>
      </div>
    </div>
  )
}

export function ScenarioSweepPanel({ scenarios, seed }: ScenarioSweepPanelProps) {
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resultSeed, setResultSeed] = useState<number | null>(null)
  const [rows, setRows] = useState<SweepRow[]>([])
  const [progress, setProgress] = useState<SweepProgress | null>(null)

  const runSeqRef = useRef(0)

  useEffect(() => {
    return () => {
      runSeqRef.current += 1
    }
  }, [])

  const handleRunSweep = useCallback(async () => {
    if (scenarios.length === 0) return
    const seq = ++runSeqRef.current
    const targetSeed = seed

    setRunning(true)
    setError(null)
    setRows([])
    setResultSeed(targetSeed)

    const collected: SweepRow[] = []
    try {
      for (let i = 0; i < scenarios.length; i += 1) {
        const item = scenarios[i]
        if (runSeqRef.current !== seq) return
        setProgress({
          completed: i,
          total: scenarios.length,
          currentName: item.name,
        })

        const res = await api.simCompare({ scenario: item.id, seed: targetSeed })
        if (runSeqRef.current !== seq) return

        const baselineAvg = res.baseline.kpi.avg_min
        const rushlessAvg = res.rushless.kpi.avg_min
        const improvementPct =
          baselineAvg > 0 ? ((baselineAvg - rushlessAvg) / baselineAvg) * 100 : 0

        collected.push({
          id: item.id,
          name: item.name,
          baselineAvg,
          rushlessAvg,
          improvementPct,
        })
        setRows([...collected])
        setProgress({
          completed: i + 1,
          total: scenarios.length,
          currentName: item.name,
        })
      }
      if (runSeqRef.current === seq) {
        setRunning(false)
      }
    } catch (err: unknown) {
      if (runSeqRef.current !== seq) return
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Scenario sweep failed. Please retry.'
      setError(msg)
      setRunning(false)
    }
  }, [scenarios, seed])

  const results = useResults()
  const liveRows = resultSeed === seed ? rows : []
  const precomputedRows: SweepRow[] = useMemo(() => {
    if (!results) return []
    const order = scenarios.length ? scenarios.map((s) => s.id) : Object.keys(results.scenarios)
    return order
      .filter((id) => results.scenarios[id])
      .map((id) => {
        const r = results.scenarios[id]
        return {
          id,
          name: r.name,
          baselineAvg: r.baseline.avg_min.mean,
          rushlessAvg: r.rushless.avg_min.mean,
          improvementPct: r.check.faster_pct,
        }
      })
  }, [results, scenarios])
  const showingPrecomputed = liveRows.length === 0 && precomputedRows.length > 0
  const visibleRows = liveRows.length > 0 ? liveRows : precomputedRows

  const avgImprovementPct = useMemo(() => {
    if (visibleRows.length === 0) return null
    const total = visibleRows.reduce((sum, row) => sum + row.improvementPct, 0)
    return total / visibleRows.length
  }, [visibleRows])

  const progressPct =
    progress && progress.total > 0
      ? Math.round((progress.completed / progress.total) * 100)
      : 0

  return (
    <Card className="min-w-0 space-y-5 p-4 sm:p-6">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="text-base font-medium tracking-[-0.01em] text-ink">Scenario sweep</h3>
            {avgImprovementPct !== null ? (
              <Badge tone={avgImprovementPct >= 0 ? 'teal' : 'rose'} className="tnum">
                Average improvement {avgImprovementPct >= 0 ? '' : '-'}
                {Math.abs(avgImprovementPct).toFixed(1)}%
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-slate">
            {showingPrecomputed
              ? `Baseline vs RushLess average delivery time, mean of seeds 1-10 (precomputed). Run it live for seed ${seed}.`
              : `Baseline vs RushLess average delivery time across all ${scenarios.length || 0} scenarios on seed ${seed}.`}
          </p>
        </div>

        <Button
          variant="primary"
          onClick={handleRunSweep}
          disabled={running || scenarios.length === 0}
          className="min-h-[40px] self-start sm:self-center lg:min-h-0"
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Play className="h-4 w-4" aria-hidden="true" />
          )}
          <span>Run live on seed {seed}</span>
        </Button>
      </div>

      {running && progress ? (
        <div className="space-y-2" aria-live="polite">
          <div className="flex items-center justify-between text-xs text-slate">
            <span>
              Running {progress.completed} of {progress.total}:{' '}
              <span className="font-medium text-ink">{progress.currentName}</span>
            </span>
            <span className="tnum font-medium text-ink">{progressPct}%</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-mist">
            <div
              className="h-full rounded-full bg-teal transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      ) : null}

      {error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
          title="Scenario sweep failed"
          description={error}
          action={
            <Button variant="primary" onClick={handleRunSweep} className="min-h-[40px] lg:min-h-0">
              Retry
            </Button>
          }
        />
      ) : visibleRows.length > 0 ? (
        <div className="tnum space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate">
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-ghost" aria-hidden="true" />
                <span>Baseline avg</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-teal" aria-hidden="true" />
                <span className="font-medium text-ink">RushLess avg</span>
              </span>
            </div>
            {avgImprovementPct !== null ? (
              <p className="text-xs text-slate">
                Mean reduction across {visibleRows.length} scenarios:{' '}
                <span
                  className={clsx(
                    'tnum font-semibold',
                    avgImprovementPct >= 0 ? 'text-teal' : 'text-rose',
                  )}
                >
                  {avgImprovementPct >= 0
                    ? `${avgImprovementPct.toFixed(1)}% faster`
                    : `${Math.abs(avgImprovementPct).toFixed(1)}% slower`}
                </span>
              </p>
            ) : null}
          </div>

          <div className="w-full min-w-0" style={{ height: 290 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={visibleRows}
                barGap={4}
                barCategoryGap="24%"
                margin={{ top: 8, right: 12, left: -12, bottom: 20 }}
              >
                <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={66}
                  tick={{ fill: 'rgb(var(--slate))', fontSize: 11 }}
                  axisLine={{ stroke: 'rgb(var(--line))' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number | string) => `${v}m`}
                  tick={{ fill: 'rgb(var(--slate))', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip content={<SweepTooltip />} cursor={{ fill: 'rgb(var(--mist))', fillOpacity: 0.7 }} />
                <Bar dataKey="baselineAvg" name="Baseline" fill="rgb(var(--ghost))" radius={[3, 3, 0, 0]} maxBarSize={24} />
                <Bar dataKey="rushlessAvg" name="RushLess" fill="rgb(var(--teal))" radius={[3, 3, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          title="Ready to sweep all scenarios"
          description="Run a sequential comparison across every Bengaluru South stress scenario on the active seed."
        />
      )}
    </Card>
  )
}
