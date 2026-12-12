import clsx from 'clsx'
import type { AblationStep, Lever } from '../../lib/types'

export interface AblationWaterfallProps {
  steps: AblationStep[]
  levers: Lever[]
  height?: number
  className?: string
}

const COLOR_GHOST = 'rgb(var(--ghost))'
const COLOR_TEAL = 'rgb(var(--teal))'
const COLOR_ROSE = 'rgb(var(--rose))'
const COLOR_INK = 'rgb(var(--ink))'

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




export function AblationWaterfall({ steps, levers, className }: AblationWaterfallProps) {
  if (steps.length === 0) {
    return <p className="py-8 text-sm text-slate">No ablation steps returned for this simulation.</p>
  }
  const leverById = new Map(levers.map((item) => [item.id, item]))
  const values = steps.map((s) => s.avg_min)
  const hi = Math.max(...values)
  const lo = Math.max(0, Math.min(...values) * 0.8)
  const span = Math.max(hi - lo, 0.001)
  const pct = (v: number) => ((v - lo) / span) * 100
  const first = steps[0]
  const last = steps[steps.length - 1]
  const total = last.avg_min - first.avg_min

  const rows = steps.slice(1).map((curr, i) => {
    const prev = steps[i]
    const diff = curr.avg_min - prev.avg_min
    const meta = leverById.get(curr.lever)
    return {
      id: curr.lever,
      label: meta?.name ?? formatLeverFallback(curr.lever),
      description: meta?.description ?? '',
      from: Math.min(prev.avg_min, curr.avg_min),
      to: Math.max(prev.avg_min, curr.avg_min),
      diff,
      avg: curr.avg_min,
    }
  })

  const Row = ({
    label,
    sub,
    left,
    width,
    color,
    value,
    valueTone,
    strong = false,
  }: {
    label: string
    sub?: string
    left: number
    width: number
    color: string
    value: string
    valueTone: string
    strong?: boolean
  }) => (
    <div
      className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[minmax(150px,220px)_1fr_84px]"
      title={sub}
    >
      <div className="min-w-0">
        <div className={clsx('truncate text-sm', strong ? 'font-semibold text-ink' : 'text-ink')}>{label}</div>
      </div>
      <div className="relative col-span-2 row-start-2 h-6 rounded-[4px] bg-mist/70 sm:col-span-1 sm:col-start-2 sm:row-start-1">
        <div
          className="absolute top-1 bottom-1 rounded-[3px]"
          style={{ left: `${left}%`, width: `${Math.max(width, 0.6)}%`, background: color }}
        />
      </div>
      <div className={clsx('tnum col-start-2 row-start-1 text-right text-sm font-medium sm:col-start-3', valueTone)}>{value}</div>
    </div>
  )

  return (
    <div className={clsx('tnum w-full min-w-0', className)}>
      <div className="mb-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLOR_TEAL }} aria-hidden="true" />
          Lowers delivery time
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: COLOR_ROSE }} aria-hidden="true" />
          Raises delivery time
        </span>
        <span className="text-faint">Levers are added one at a time, in order; hover a row for what it does.</span>
      </div>
      <div className="divide-y divide-line/70">
        <Row label="Baseline" left={0} width={pct(first.avg_min)} color={COLOR_GHOST}
          value={`${first.avg_min.toFixed(1)} min`} valueTone="text-slate" strong />
        {rows.map((r) => (
          <Row
            key={r.id}
            label={r.label}
            sub={r.description}
            left={pct(r.from)}
            width={pct(r.to) - pct(r.from)}
            color={Math.abs(r.diff) < 0.05 ? '#A3A8AE' : r.diff < 0 ? COLOR_TEAL : COLOR_ROSE}
            value={formatDeltaLabel(r.diff)}
            valueTone={Math.abs(r.diff) < 0.05 ? 'text-faint' : r.diff < 0 ? 'text-teal' : 'text-rose'}
          />
        ))}
        <Row label="RushLess" left={0} width={pct(last.avg_min)} color={COLOR_INK}
          value={`${last.avg_min.toFixed(1)} min`} valueTone="text-ink" strong />
      </div>
      <p className="mt-3 text-xs text-slate">
        Net change{' '}
        <span className={clsx('font-medium', total <= 0 ? 'text-teal' : 'text-rose')}>{formatDeltaLabel(total)}</span>{' '}
        ({((total / first.avg_min) * 100).toFixed(0)}%). Bars start at {lo.toFixed(0)} min so small steps stay visible.
      </p>
    </div>
  )
}
