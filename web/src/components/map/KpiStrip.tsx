import clsx from 'clsx'
import type { LiveKpi } from '../../lib/types'
import { Card, Skeleton } from '../ui'

export interface KpiStripProps {
  rushlessKpi: LiveKpi | null
  baselineKpi: LiveKpi | null
  className?: string
}

interface MetricRowConfig {
  label: string
  format: (kpi: LiveKpi) => string
}

const METRICS: MetricRowConfig[] = [
  { label: 'Avg delivery', format: (k) => `${k.avg_min.toFixed(1)} min` },
  { label: 'On-time', format: (k) => `${k.on_time_pct.toFixed(1)}%` },
  { label: 'Cost / order', format: (k) => `₹${k.cost_per_order.toFixed(1)}` },
  { label: 'Speed breaches', format: (k) => String(k.breaches) },
  { label: 'Decision ms', format: (k) => `${k.decision_ms.toFixed(2)} ms` },
]

export function KpiStrip({ rushlessKpi, baselineKpi, className }: KpiStripProps) {
  const ready = rushlessKpi !== null || baselineKpi !== null

  return (
    <Card
      padding="sm"
      className={clsx('bg-paper/95 shadow-soft backdrop-blur-sm', className)}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2 text-xs">
        <span className="font-semibold text-ink">Live fleet comparison</span>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-teal">
            <span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />
            <span>RushLess</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-slate">
            <span className="h-2 w-2 rounded-full bg-ghost" aria-hidden="true" />
            <span>Baseline</span>
          </span>
        </div>
      </div>

      {!ready ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {METRICS.map((m) => (
            <div key={m.label} className="space-y-1.5">
              <span className="text-xs text-slate">{m.label}</span>
              <Skeleton className="h-5 w-20" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {METRICS.map((m) => (
            <div key={m.label} className="min-w-0 space-y-0.5">
              <div className="truncate text-xs text-slate">{m.label}</div>
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="tnum text-base font-medium tracking-[-0.01em] text-ink">
                  {rushlessKpi ? (
                    <span className="text-teal">{m.format(rushlessKpi)}</span>
                  ) : (
                    '—'
                  )}
                </span>
                <span className="tnum text-xs font-medium text-faint">
                  {baselineKpi ? m.format(baselineKpi) : '—'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
