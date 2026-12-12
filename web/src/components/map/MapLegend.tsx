import clsx from 'clsx'
import { Card } from '../ui'

export interface MapLegendProps {
  className?: string
}

export function MapLegend({ className }: MapLegendProps) {
  return (
    <Card
      padding="none"
      aria-label="Map legend"
      className={clsx('bg-paper/95 px-3 py-2 shadow-soft backdrop-blur-sm', className)}
    >
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-slate">
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full border border-paper bg-teal ring-1 ring-teal/30"
            aria-hidden="true"
          />
          <span>RushLess rider</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-ghost/60" aria-hidden="true" />
          <span>Baseline rider</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full border border-teal bg-teal-soft"
            aria-hidden="true"
          />
          <span>Order</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full border border-paper bg-ink ring-1 ring-ink/20"
            aria-hidden="true"
          />
          <span>Store</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-[3px] w-4 rounded-full bg-teal" aria-hidden="true" />
          <span>Carrying orders</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-4 border-t-2 border-dashed border-teal/50" aria-hidden="true" />
          <span>To store / repositioning</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-full border border-amber/60 bg-amber/20"
            aria-hidden="true"
          />
          <span>Flood spot</span>
        </span>
      </div>
    </Card>
  )
}
