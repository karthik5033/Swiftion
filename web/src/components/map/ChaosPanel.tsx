import clsx from 'clsx'
import { CloudRain, PackageX, Trophy, UserMinus, type LucideIcon } from 'lucide-react'
import type { ChaosKind } from '../../lib/types'
import { Button, Card } from '../ui'
import { formatSimClock, type ChaosEvent } from './live-utils'

interface ChaosAction {
  kind: ChaosKind
  label: string
  icon: LucideIcon
}

const CHAOS_ACTIONS: ChaosAction[] = [
  { kind: 'monsoon', label: 'Monsoon', icon: CloudRain },
  { kind: 'riders_off', label: 'Riders log off', icon: UserMinus },
  { kind: 'stockout', label: 'Stock-out', icon: PackageX },
  { kind: 'match', label: 'Match night', icon: Trophy },
]

export interface ChaosPanelProps {
  disabled: boolean
  events: ChaosEvent[]
  onTriggerChaos: (kind: ChaosKind, label: string) => void
  className?: string
}

export function ChaosPanel({
  disabled,
  events,
  onTriggerChaos,
  className,
}: ChaosPanelProps) {
  return (
    <Card
      padding="sm"
      className={clsx('space-y-3 bg-paper/95 shadow-soft backdrop-blur-sm', className)}
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-ink">Chaos injection</h3>
        <span className="text-xs text-slate">Live shock</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {CHAOS_ACTIONS.map((action) => {
          const Icon = action.icon
          return (
            <Button
              key={action.kind}
              variant="secondary"
              size="sm"
              disabled={disabled}
              onClick={() => onTriggerChaos(action.kind, action.label)}
              className="min-h-[40px] justify-start px-2.5 md:min-h-0"
            >
              <Icon className="h-3.5 w-3.5 shrink-0 text-amber" aria-hidden="true" />
              <span className="truncate">{action.label}</span>
            </Button>
          )
        })}
      </div>

      <div className="border-t border-line pt-2.5">
        <div className="mb-1.5 flex items-center justify-between text-xs text-slate">
          <span>Event log</span>
          <span className="tnum text-faint">{events.length}/20</span>
        </div>

        {events.length === 0 ? (
          <p className="rounded-control border border-dashed border-line bg-mist/60 px-2.5 py-2 text-xs text-faint">
            Trigger an event to test fleet resilience.
          </p>
        ) : (
          <ul className="max-h-24 space-y-1.5 overflow-y-auto" aria-live="polite">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="tnum flex items-center gap-2 rounded-control border border-line bg-mist px-2.5 py-1.5 text-xs text-ink"
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber"
                  aria-hidden="true"
                />
                <span className="truncate">{ev.message} · {formatSimClock(ev.minute * 60).clock}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  )
}
