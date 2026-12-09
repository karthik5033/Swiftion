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
  swiftion: HistBucket[]
  height?: number
  className?: string
}

interface MergedBucket {
  bucket_min: number
  label: string
  baseline: number
  swiftion: number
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
  swiftion: HistBucket[],
): MergedBucket[] {
  const all = [...baseline, ...swiftion]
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
  const swMap = new Map(swiftion.map((b) => [b.bucket_min, b.count]))
  const minKey = sortedKeys[0]
  const maxKey = sortedKeys[sortedKeys.length - 1]

  const rows: MergedBucket[] = []
  for (let b = minKey; b <= maxKey; b += step) {
    rows.push({
      bucket_min: b,
      label: `${b}–${b + step}m`,
      baseline: baseMap.get(b) ?? 0,
      swiftion: swMap.get(b) ?? 0,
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
          const isSwiftion = entry.dataKey === 'swiftion'
          return (
            <div
              key={String(entry.dataKey)}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-slate">
                <span
                  className={clsx(
                    'inline-block h-2 w-2 rounded-sm',
                    isSwiftion ? 'bg-teal' : 'bg-ghost',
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
  swiftion,
  height = 260,
  className,
}: FleetHistogramProps) {
  const data = mergeHistograms(baseline, swiftion)

  return (
    <div className={clsx('tnum w-full min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate">
        <span className="inline-flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-sm bg-teal/80"
            aria-hidden="true"
          />
          <span className="font-medium text-ink">Swiftion</span>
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
            <CartesianGrid stroke="#E3E5E1" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: '#5B626B', fontSize: 12 }}
              axisLine={{ stroke: '#E3E5E1' }}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fill: '#5B626B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={44}
              allowDecimals={false}
            />
            <Tooltip content={<HistogramTooltip />} cursor={{ fill: '#F5F6F4' }} />
            <Bar
              dataKey="baseline"
              name="Baseline"
              fill="#A7ADB3"
              fillOpacity={0.45}
              radius={[3, 3, 0, 0]}
              maxBarSize={28}
            />
            <Bar
              dataKey="swiftion"
              name="Swiftion"
              fill="#0F6E68"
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
