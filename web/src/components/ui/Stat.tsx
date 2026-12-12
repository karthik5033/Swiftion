import { ArrowDown, ArrowUp } from 'lucide-react'
import clsx from 'clsx'

export interface StatProps {
  label: string
  value: string | number
  unit?: string
  delta?: number | null
  deltaSuffix?: string
  deltaLabel?: string
  lowerIsBetter?: boolean
  className?: string
}

export function Stat({
  label,
  value,
  unit,
  delta,
  deltaSuffix = '%',
  deltaLabel,
  lowerIsBetter = false,
  className,
}: StatProps) {
  const hasDelta = delta !== undefined && delta !== null && Number.isFinite(delta)
  const isZero = hasDelta && delta === 0
  const isPositive = hasDelta && delta > 0
  const isGood = hasDelta && !isZero ? (lowerIsBetter ? delta < 0 : delta > 0) : null

  return (
    <div className={clsx('flex flex-col gap-1', className)}>
      <span className="text-sm text-slate">{label}</span>
      <div className="flex items-baseline gap-1.5">
        <span className="tnum text-[26px] font-normal tracking-[-0.03em] text-ink">
          {value}
        </span>
        {unit ? <span className="text-sm text-slate">{unit}</span> : null}
      </div>
      {hasDelta ? (
        <div className="flex items-center gap-1.5 text-xs">
          <span
            className={clsx(
              'tnum inline-flex items-center gap-0.5 font-medium',
              isZero
                ? 'text-slate'
                : isGood
                  ? 'text-teal'
                  : 'text-rose',
            )}
          >
            {!isZero ? (
              isPositive ? (
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              )
            ) : null}
            <span>
              {Math.abs(delta).toFixed(1)}
              {deltaSuffix}
            </span>
          </span>
          {deltaLabel ? <span className="text-faint">{deltaLabel}</span> : null}
        </div>
      ) : null}
    </div>
  )
}
