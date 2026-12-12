import clsx from 'clsx'
import { statusBadgeTone, statusLabel } from '../../components/map/live-utils'
import { Badge, Drawer } from '../../components/ui'
import type { RiderSummary } from '../../lib/types'

export interface RiderMeterProps {
  kind: 'fatigue' | 'fairness'
  value: number
  compact?: boolean
}

export interface RiderDrawerProps {
  rider: RiderSummary | null
  onClose: () => void
}

function clampPct(value: number): number {
  return Math.round(Math.min(1, Math.max(0, value)) * 100)
}

function meterBarColor(kind: 'fatigue' | 'fairness', pct: number): string {
  if (kind === 'fatigue') {
    if (pct >= 85) return 'bg-rose'
    if (pct >= 65) return 'bg-amber'
    return 'bg-teal'
  }
  if (pct >= 70) return 'bg-teal'
  if (pct >= 45) return 'bg-amber'
  return 'bg-rose'
}

export function RiderMeter({ kind, value, compact = false }: RiderMeterProps) {
  const pct = clampPct(value)
  const colorClass = meterBarColor(kind, pct)
  const ariaLabel = `${kind === 'fatigue' ? 'Fatigue' : 'Fairness'} ${pct}%`

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div
          className="h-1.5 w-16 overflow-hidden rounded-full bg-mist"
          role="progressbar"
          aria-label={ariaLabel}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className={clsx('h-full rounded-full transition-all', colorClass)} style={{ width: `${pct}%` }} />
        </div>
        <span className="tnum w-9 text-right text-xs text-slate">{pct}%</span>
      </div>
    )
  }

  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-mist"
      role="progressbar"
      aria-label={ariaLabel}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className={clsx('h-full rounded-full', colorClass)} style={{ width: `${pct}%` }} />
    </div>
  )
}

export function RiderDrawer({ rider, onClose }: RiderDrawerProps) {
  return (
    <Drawer
      open={Boolean(rider)}
      onClose={onClose}
      title={rider ? `Rider ${rider.id}` : undefined}
      description={rider ? statusLabel(rider.status) : undefined}
    >
      {rider ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 rounded-panel border border-line bg-mist/50 p-4 text-sm">
            <div>
              <div className="text-xs text-slate">Status</div>
              <div className="mt-1">
                <Badge tone={statusBadgeTone(rider.status)}>
                  {statusLabel(rider.status)}
                </Badge>
              </div>
            </div>
            <div>
              <div className="text-xs text-slate">Orders delivered</div>
              <div className="tnum mt-1 font-semibold text-ink">{rider.orders_done}</div>
            </div>
            <div>
              <div className="text-xs text-slate">Distance covered</div>
              <div className="tnum mt-1 font-semibold text-ink">{rider.km.toFixed(2)} km</div>
            </div>
            <div>
              <div className="text-xs text-slate">Peak road speed</div>
              <div className="tnum mt-1 font-semibold text-ink">{rider.max_speed} km/h</div>
            </div>
            <div>
              <div className="text-xs text-slate">Breaks started</div>
              <div className="tnum mt-1 font-semibold text-ink">{rider.breaks}</div>
            </div>
            <div>
              <div className="text-xs text-slate">Active hours</div>
              <div className="tnum mt-1 font-semibold text-ink">
                {rider.hours.toFixed(2)} hrs
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-panel border border-line bg-paper p-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate">Shift fatigue</span>
                <span className="tnum font-semibold text-ink">{clampPct(rider.fatigue)}%</span>
              </div>
              <RiderMeter kind="fatigue" value={rider.fatigue} />
              <p className="text-xs text-faint">
                Mandatory 10-minute safety break triggers at 100% continuous work streak.
              </p>
            </div>

            <div className="space-y-1.5 border-t border-line pt-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate">Workload fairness</span>
                <span className="tnum font-semibold text-ink">
                  {clampPct(rider.fairness)}% ({rider.fairness.toFixed(2)})
                </span>
              </div>
              <RiderMeter kind="fairness" value={rider.fairness} />
              <p className="text-xs text-faint">
                Measures how closely this rider&apos;s order count matches the fleet mean.
              </p>
            </div>
          </div>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">Why did I get this order?</h3>
            <div className="rounded-panel border border-line bg-mist/40 p-4">
              <p className="text-sm leading-relaxed text-ink">{rider.last_decision}</p>
            </div>
          </section>
        </div>
      ) : null}
    </Drawer>
  )
}
