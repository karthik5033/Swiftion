import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import clsx from 'clsx'
import type { AblationStep, Lever } from '../../lib/types'

export interface AblationWaterfallProps {
  steps: AblationStep[]
  levers: Lever[]
  height?: number
  className?: string
}

type WaterfallKind = 'baseline' | 'lever' | 'swiftion'

interface WaterfallRow {
  id: string
  label: string
  description: string
  base: number
  delta: number
  diff: number
  avgMin: number
  barLabel: string
  color: string
  kind: WaterfallKind
}

interface TooltipPayloadEntry {
  payload?: WaterfallRow
}

interface WaterfallTooltipProps {
  active?: boolean
  payload?: readonly TooltipPayloadEntry[]
}

const COLOR_GHOST = '#A7ADB3'
const COLOR_TEAL = '#0F6E68'
const COLOR_ROSE = '#B4402F'
const COLOR_INK = '#1A1D21'

function formatLeverFallback(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ')
}

function formatDeltaLabel(diff: number): string {
  const rounded = Number(diff.toFixed(1))
  if (rounded === 0) return '0.0 min'
  const sign = rounded < 0 ? '−' : '+'
  return `${sign}${Math.abs(rounded).toFixed(1)} min`
}

function computeYAxisDomain(steps: AblationStep[]): [number, number] {
  if (steps.length === 0) return [0, 1]
  let minAvg = steps[0].avg_min
  let maxAvg = steps[0].avg_min
  for (let i = 1; i < steps.length; i += 1) {
    const val = steps[i].avg_min
    if (val < minAvg) minAvg = val
    if (val > maxAvg) maxAvg = val
  }
  const yMin = Math.floor(minAvg * 0.9)
  const yMax = Math.max(yMin + 1, Math.ceil(maxAvg * 1.05))
  return [yMin, yMax]
}

function buildWaterfallRows(
  steps: AblationStep[],
  levers: Lever[],
  yMin: number,
): WaterfallRow[] {
  if (steps.length === 0) return []
  const leverById = new Map(levers.map((item) => [item.id, item]))
  const rows: WaterfallRow[] = []

  const first = steps[0]
  rows.push({
    id: first.lever,
    label: 'Baseline',
    description: 'Standard nearest-store, single-order dispatch.',
    base: yMin,
    delta: Number(Math.max(0, first.avg_min - yMin).toFixed(2)),
    diff: 0,
    avgMin: first.avg_min,
    barLabel: `${first.avg_min.toFixed(1)} min`,
    color: COLOR_GHOST,
    kind: 'baseline',
  })

  for (let i = 1; i < steps.length; i += 1) {
    const prev = steps[i - 1]
    const curr = steps[i]
    const diff = curr.avg_min - prev.avg_min
    const lowersTime = diff <= 0
    const meta = leverById.get(curr.lever)

    rows.push({
      id: curr.lever,
      label: meta?.name ?? formatLeverFallback(curr.lever),
      description: meta?.description ?? '',
      base: Number((lowersTime ? curr.avg_min : prev.avg_min).toFixed(2)),
      delta: Number(Math.abs(diff).toFixed(2)),
      diff: Number(diff.toFixed(2)),
      avgMin: curr.avg_min,
      barLabel: formatDeltaLabel(diff),
      color: lowersTime ? COLOR_TEAL : COLOR_ROSE,
      kind: 'lever',
    })
  }

  const last = steps[steps.length - 1]
  rows.push({
    id: 'swiftion_total',
    label: 'Swiftion',
    description: 'Full Swiftion fleet with all operational levers active.',
    base: yMin,
    delta: Number(Math.max(0, last.avg_min - yMin).toFixed(2)),
    diff: Number((last.avg_min - first.avg_min).toFixed(2)),
    avgMin: last.avg_min,
    barLabel: `${last.avg_min.toFixed(1)} min`,
    color: COLOR_INK,
    kind: 'swiftion',
  })

  return rows
}

function WaterfallTooltip({ active, payload }: WaterfallTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const row = payload[0]?.payload
  if (!row) return null

  const diffSign = row.diff > 0 ? '+' : ''
  const diffTone = row.diff <= 0 ? 'text-teal' : 'text-rose'

  return (
    <div className="max-w-[240px] rounded-control border border-line bg-paper px-3 py-2 text-xs shadow-soft">
      <p className="font-medium text-ink">{row.label}</p>
      {row.description ? (
        <p className="mt-0.5 leading-snug text-slate">{row.description}</p>
      ) : null}
      <div className="mt-2 space-y-1 border-t border-line pt-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate">Avg delivery</span>
          <span className="tnum font-medium text-ink">{row.avgMin.toFixed(2)} min</span>
        </div>
        {row.kind === 'lever' ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate">Step impact</span>
            <span className={clsx('tnum font-medium', diffTone)}>
              {diffSign}
              {row.diff.toFixed(2)} min
            </span>
          </div>
        ) : row.kind === 'swiftion' ? (
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate">Net vs baseline</span>
            <span className={clsx('tnum font-medium', diffTone)}>
              {diffSign}
              {row.diff.toFixed(2)} min
            </span>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function AblationWaterfall({
  steps,
  levers,
  height = 300,
  className,
}: AblationWaterfallProps) {
  const [yMin, yMax] = computeYAxisDomain(steps)
  const data = buildWaterfallRows(steps, levers, yMin)

  if (data.length === 0) {
    return (
      <p className="py-8 text-sm text-slate">
        No ablation steps returned for this simulation.
      </p>
    )
  }

  return (
    <div className={clsx('tnum w-full min-w-0', className)}>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-ghost" aria-hidden="true" />
          <span>Baseline avg</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-teal" aria-hidden="true" />
          <span>Lowers delivery time</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose" aria-hidden="true" />
          <span>Raises delivery time</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-ink" aria-hidden="true" />
          <span className="font-medium text-ink">Swiftion total</span>
        </span>
      </div>

      <div className="w-full min-w-0" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            barCategoryGap="22%"
            margin={{ top: 24, right: 12, left: -12, bottom: 20 }}
          >
            <CartesianGrid stroke="#E3E5E1" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="label"
              interval={0}
              angle={-22}
              textAnchor="end"
              height={72}
              tick={{ fill: '#5B626B', fontSize: 11 }}
              axisLine={{ stroke: '#E3E5E1' }}
              tickLine={false}
            />
            <YAxis
              domain={[yMin, yMax]}
              tickFormatter={(v: number | string) => `${v}m`}
              tick={{ fill: '#5B626B', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip
              content={<WaterfallTooltip />}
              cursor={{ fill: '#F5F6F4', fillOpacity: 0.7 }}
            />
            <Bar
              dataKey="base"
              stackId="waterfall"
              fill="transparent"
              tooltipType="none"
              isAnimationActive={false}
            />
            <Bar
              dataKey="delta"
              stackId="waterfall"
              radius={[3, 3, 3, 3]}
              minPointSize={2}
              maxBarSize={42}
            >
              {data.map((entry) => (
                <Cell key={entry.id} fill={entry.color} />
              ))}
              <LabelList
                dataKey="barLabel"
                position="top"
                offset={6}
                fill="#1A1D21"
                fontSize={11}
                fontWeight={500}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
