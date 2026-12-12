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
import type { HistBucket } from '../../lib/types'

export interface FleetHistogramProps {
  baseline: HistBucket[]
  rushless: HistBucket[]
  height?: number
  className?: string
}

interface MergedBucket {
  bucket_min: number
  label: string
  baseline: number
  rushless: number
}

interface TooltipPayloadItem {
  dataKey?: string | number
  name?: string | number
  value?: string | number
}

interface CustomTooltipProps {
  active?: boolean
  payload?: readonly TooltipPayloadItem[]
  label?: string | number
}

function mergeHistograms(
  baseline: HistBucket[],
  rushless: HistBucket[],
): MergedBucket[] {
  const all = [...baseline, ...rushless]
  if (all.length === 0) return []

  const sortedKeys = Array.from(new Set(all.map((b) => b.bucket_min))).sort(
    (a, b) => a - b,
  )
  let step = 2
  if (sortedKeys.length >= 2) {
    const diffs = sortedKeys
      .slice(1)
      .map((val, idx) => val - sortedKeys[idx])
      .filter((d) => d > 0)
    if (diffs.length > 0) {
      step = Math.min(...diffs)
    }
  }

  const baseMap = new Map(baseline.map((b) => [b.bucket_min, b.count]))
  const swMap = new Map(rushless.map((b) => [b.bucket_min, b.count]))
  const minKey = sortedKeys[0]
  const maxKey = sortedKeys[sortedKeys.length - 1]

  const rows: MergedBucket[] = []
  for (let b = minKey; b <= maxKey; b += step) {
    rows.push({
      bucket_min: b,
      label: `${b}–${b + step}m`,
      baseline: baseMap.get(b) ?? 0,
      rushless: swMap.get(b) ?? 0,
    })
  }
  return rows
}

function HistogramTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null

  return (
    <div className="rounded-control border border-line bg-paper px-3 py-2 text-xs shadow-soft">
      <p className="tnum mb-1.5 font-medium text-ink">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const isRushLess = entry.dataKey === 'rushless'
          return (
            <div
              key={String(entry.dataKey)}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-slate">
                <span
                  className={clsx(
                    'inline-block h-2 w-2 rounded-sm',
                    isRushLess ? 'bg-teal' : 'bg-ghost',
                  )}
                  aria-hidden="true"
                />
                {entry.name}
              </span>
              <span className="tnum font-medium text-ink">
                {entry.value ?? 0} orders
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function FleetHistogram({
  baseline,
  rushless,
  height = 260,
  className,
}: FleetHistogramProps) {
  const data = mergeHistograms(baseline, rushless)

  return (
    <div className={clsx('tnum w-full min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate">
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-sm bg-teal/80"
            aria-hidden="true"
          />
          <span className="font-medium text-ink">RushLess</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-sm bg-ghost/60"
            aria-hidden="true"
          />
          <span>Baseline</span>
        </span>
      </div>
      <div className="w-full min-w-0" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            barGap="-100%"
            barCategoryGap="18%"
            margin={{ top: 6, right: 12, left: -12, bottom: 2 }}
          >
            <CartesianGrid stroke="rgb(var(--line))" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: 'rgb(var(--slate))', fontSize: 12 }}
              axisLine={{ stroke: 'rgb(var(--line))' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: 'rgb(var(--slate))', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={44}
              allowDecimals={false}
            />
            <Tooltip content={<HistogramTooltip />} cursor={{ fill: 'rgb(var(--mist))' }} />
            <Bar
              dataKey="baseline"
              name="Baseline"
              fill="rgb(var(--ghost))"
              fillOpacity={0.45}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            <Bar
              dataKey="rushless"
              name="RushLess"
              fill="rgb(var(--teal))"
              fillOpacity={0.78}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
