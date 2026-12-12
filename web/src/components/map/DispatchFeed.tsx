import clsx from 'clsx'
import type { LiveDecision } from '../../lib/types'
import { Card } from '../ui'
import { formatSimClock } from './live-utils'

export type FeedItem = LiveDecision & { id: string }

export interface DispatchFeedProps {
  items: FeedItem[]
  onSelectRider?: (riderId: string) => void
  className?: string
}

/** The RushLess dispatcher's latest decisions, each with the reason it gave. */
export function DispatchFeed({ items, onSelectRider, className }: DispatchFeedProps) {
  return (
    <Card padding="sm" className={clsx('bg-paper/95 shadow-soft backdrop-blur-sm', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-ink">What RushLess just decided</h3>
        <span className="text-xs text-slate tnum">{items.length > 0 ? `${items.length} recent` : ''}</span>
      </div>
      {items.length === 0 ? (
        <p className="mt-2 text-xs leading-relaxed text-slate">
          Every assignment, batch and reposition appears here with its reason as the shift plays.
        </p>
      ) : (
        <ol className="mt-2 max-h-[240px] space-y-0.5 overflow-y-auto pr-1">
          {items.map((d) => (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => onSelectRider?.(d.rider)}
                disabled={!onSelectRider}
                className="grid w-full grid-cols-[38px_1fr] gap-2 rounded-control px-1.5 py-1.5 text-left hover:bg-mist disabled:hover:bg-transparent"
              >
                <span className="pt-px font-mono text-[11px] text-faint tnum">{formatSimClock(d.t).clock}</span>
                <span className="text-xs leading-snug text-ink">
                  <span className="font-medium text-teal">{d.rider}</span> · {d.text}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
