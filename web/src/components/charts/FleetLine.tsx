import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import clsx from 'clsx'
import type { TimelinePoint } from '../../lib/types'

export interface FleetLineProps {
  baseline: TimelinePoint[]
  rushless: TimelinePoint[]
  height?: number
  className?: string
}

interface MergedPoint {
  minute: number
  baseline_avg: number | null
  rushless_avg: number | null
}

interface TooltipPayloadItem {
  dataKey?: string | number
  name?: string | number
  value?: string | number
  color?: string
}

interface CustomTooltipProps {
  active?: boolean
  payload?: readonly TooltipPayloadItem[]
  label?: string | number
}

function mergeTimelines(
  baseline: TimelinePoint[],
  rushless: TimelinePoint[],
): MergedPoint[] {
  const byMinute = new Map<number, MergedPoint>()

  for (const pt of baseline) {
    byMinute.set(pt.minute, {
      minute: pt.minute,
      baseline_avg: pt.avg_min,
      rushless_avg: null,
    })
  }

  for (const pt of rushless) {
    const existing = byMinute.get(pt.minute)
    if (existing) {
      existing.rushless_avg = pt.avg_min
    } else {
      byMinute.set(pt.minute, {
        minute: pt.minute,
        baseline_avg: null,
        rushless_avg: pt.avg_min,
      })
    }
  }

  return Array.from(byMinute.values()).sort((a, b) => a.minute - b.minute)
}

function LineTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="rounded-control border border-line bg-paper px-3 py-2 text-xs shadow-soft">
      <p className="tnum mb-1.5 font-medium text-ink">Minute {label}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const val =
            typeof entry.value === 'number' ? `${entry.value.toFixed(1)} min` : '—'
          const isRushLess = entry.dataKey === 'rushless_avg'
          return (
            <div
              key={String(entry.dataKey)}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-slate">
                <span
                  className={clsx(
                    'inline-block h-2 w-2 rounded-full',
                    isRushLess ? 'bg-teal' : 'bg-ghost',
                  )}
                  aria-hidden="true"
                />
                {entry.name}
              </span>
              <span className="tnum font-medium text-ink">{val}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function FleetLine({
  baseline,
  rushless,
  height = 260,
  className,
}: FleetLineProps) {
  const data = mergeTimelines(baseline, rushless)

  return (
    <div className={clsx('tnum w-full min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate">
        <span className="inline-flex items-center gap-2">
          <span className="h-[2px] w-4 rounded-full bg-teal" aria-hidden="true" />
          <span className="font-medium text-ink">RushLess</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-0 w-4 border-t-2 border-dashed border-ghost"
            aria-hidden="true"
          />
          <span>Baseline</span>
        </span>
      </div>
      <div className="w-full min-w-0" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 12, left: -12, bottom: 2 }}>
            <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="minute"
              tickFormatter={(v: number | string) => `${v}m`}
              tick={{ fill: 'rgb(var(--slate))', fontSize: 12 }}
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
            <Tooltip
              content={<LineTooltip />}
              cursor={{ stroke: 'rgb(var(--line))', strokeWidth: 1 }}
            />
            <Line
              type="monotone"
              dataKey="baseline_avg"
              name="Baseline"
              stroke="rgb(var(--ghost))"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              activeDot={{ r: 4, fill: 'rgb(var(--ghost))', stroke: 'rgb(var(--paper))', strokeWidth: 1.5 }}
              connectNulls
            />
            <Line
              type="monotone"
              dataKey="rushless_avg"
              name="RushLess"
              stroke="rgb(var(--teal))"
              strokeWidth={2.25}
              dot={false}
              activeDot={{ r: 4, fill: 'rgb(var(--teal))', stroke: 'rgb(var(--paper))', strokeWidth: 1.5 }}
              connectNulls
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
