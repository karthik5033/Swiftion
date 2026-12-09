import { useEffect, useState } from 'react'
import clsx from 'clsx'
import { api } from '../../lib/api'
import type { DecisionDetail, LiveOrder, LiveRider, RiderSummary } from '../../lib/types'
import { Badge, Button, Drawer, Skeleton } from '../ui'
import {
  formatSimClock,
  statusBadgeTone,
  statusLabel,
  type SelectedEntity,
} from './live-utils'

export interface WhyDrawerProps {
  selected: SelectedEntity | null
  latestRider?: LiveRider
  latestOrder?: LiveOrder
  scenario: string
  seed: number
  tSeconds: number
  onClose: () => void
}

export function WhyDrawer({
  selected,
  latestRider,
  latestOrder,
  scenario,
  seed,
  tSeconds,
  onClose,
}: WhyDrawerProps) {
  const [decision, setDecision] = useState<DecisionDetail | null>(null)
  const [decisionLoading, setDecisionLoading] = useState(false)
  const [decisionError, setDecisionError] = useState<string | null>(null)
  const [retryToken, setRetryToken] = useState(0)

  const [riderSummary, setRiderSummary] = useState<RiderSummary | null>(null)
  const [riderLoading, setRiderLoading] = useState(false)

  const orderId = selected?.kind === 'order' ? selected.order.id : null
  const riderId = selected?.kind === 'rider' ? selected.rider.id : null

  useEffect(() => {
    if (!orderId) {
      setDecision(null)
      setDecisionError(null)
      setDecisionLoading(false)
      return
    }
    let active = true
    setDecisionLoading(true)
    setDecisionError(null)
    api
      .decision(orderId, scenario, seed)
      .then((res) => {
        if (active) {
          setDecision(res)
          setDecisionLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setDecision(null)
          setDecisionError(
            err instanceof Error ? err.message : 'Unable to load decision trace.',
          )
          setDecisionLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [orderId, scenario, seed, retryToken])

  useEffect(() => {
    if (!riderId) {
      setRiderSummary(null)
      setRiderLoading(false)
      return
    }
    let active = true
    setRiderLoading(true)
    api
      .riders(scenario, seed)
      .then((list) => {
        if (active) {
          setRiderSummary(list.find((r) => r.id === riderId) ?? null)
          setRiderLoading(false)
        }
      })
      .catch(() => {
        if (active) {
          setRiderSummary(null)
          setRiderLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [riderId, scenario, seed])

  const activeOrder =
    selected?.kind === 'order' ? (latestOrder ?? selected.order) : null
  const activeRider =
    selected?.kind === 'rider' ? (latestRider ?? selected.rider) : null

  const subtitle = activeOrder
    ? `Order ${activeOrder.id}`
    : activeRider
      ? `Rider ${activeRider.id}`
      : undefined

  return (
    <Drawer
      open={Boolean(selected)}
      onClose={onClose}
      title="Why?"
      description={subtitle}
    >
      {activeOrder ? (
        <OrderWhyBody
          order={activeOrder}
          decision={decision}
          loading={decisionLoading}
          error={decisionError}
          onRetry={() => setRetryToken((n) => n + 1)}
        />
      ) : activeRider ? (
        <RiderWhyBody
          rider={activeRider}
          summary={riderSummary}
          loadingSummary={riderLoading}
          tSeconds={tSeconds}
        />
      ) : null}
    </Drawer>
  )
}

function OrderWhyBody({
  order,
  decision,
  loading,
  error,
  onRetry,
}: {
  order: LiveOrder
  decision: DecisionDetail | null
  loading: boolean
  error: string | null
  onRetry: () => void
}) {
  const etaText =
    Number.isFinite(order.eta_lo) && Number.isFinite(order.eta_hi)
      ? `${Math.round(order.eta_lo)}–${Math.round(order.eta_hi)} min`
      : 'Pending'

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 rounded-panel border border-line bg-mist/60 p-4 text-sm">
        <div>
          <div className="text-xs text-slate">Status</div>
          <div className="mt-1">
            <Badge tone={statusBadgeTone(order.status)}>
              {statusLabel(order.status)}
            </Badge>
          </div>
        </div>
        <div>
          <div className="text-xs text-slate">ETA window</div>
          <div className="tnum mt-1 font-medium text-ink">{etaText}</div>
        </div>
        <div>
          <div className="text-xs text-slate">Store</div>
          <div className="tnum mt-1 font-medium text-ink">
            {decision?.store ?? order.store ?? 'Pending'}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate">Assigned rider</div>
          <div className="tnum mt-1 font-medium text-ink">
            {decision?.rider ?? 'Unassigned'}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">Decision timeline</h3>

        {loading ? (
          <Skeleton lines={4} />
        ) : error ? (
          <div className="space-y-3 rounded-panel border border-line bg-mist/60 p-4">
            <p className="text-sm text-slate">{error}</p>
            <Button variant="secondary" size="sm" onClick={onRetry} className="min-h-[40px] lg:min-h-0">
              Retry
            </Button>
          </div>
        ) : decision && decision.reasons.length > 0 ? (
          <ol className="relative space-y-4 pl-7">
            <span
              className="absolute bottom-2 left-[11px] top-2 w-px bg-line"
              aria-hidden="true"
            />
            {decision.reasons.map((reason, idx) => (
              <li key={idx} className="relative">
                <span
                  className="tnum absolute -left-7 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border border-teal/30 bg-teal-soft text-xs font-semibold text-teal"
                  aria-hidden="true"
                >
                  {idx + 1}
                </span>
                <p className="text-sm leading-relaxed text-ink">{reason}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-slate">
            No dispatch reasoning recorded for this order yet.
          </p>
        )}
      </div>
    </div>
  )
}

function RiderWhyBody({
  rider,
  summary,
  loadingSummary,
  tSeconds,
}: {
  rider: LiveRider
  summary: RiderSummary | null
  loadingSummary: boolean
  tSeconds: number
}) {
  const fatiguePct = Math.round(Math.min(1, Math.max(0, rider.fatigue)) * 100)
  const { clock } = formatSimClock(tSeconds)

  return (
    <div className="space-y-6">
      <div className="space-y-4 rounded-panel border border-line bg-mist/60 p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate">Current status</span>
          <Badge tone={statusBadgeTone(rider.status)}>
            {statusLabel(rider.status)}
          </Badge>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate">Shift fatigue</span>
            <span className="tnum font-semibold text-ink">{fatiguePct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-paper border border-line">
            <div
              className={clsx(
                'h-full rounded-full transition-all duration-300',
                fatiguePct >= 85
                  ? 'bg-rose'
                  : fatiguePct >= 65
                    ? 'bg-amber'
                    : 'bg-teal',
              )}
              style={{ width: `${fatiguePct}%` }}
            />
          </div>
          <p className="text-xs text-faint">
            Mandatory 10 min safety break triggers at 100% continuous streak.
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-ink">Last known info</h3>
        <dl className="grid grid-cols-2 gap-3 rounded-panel border border-line bg-paper p-4 text-sm">
          <div>
            <dt className="text-xs text-slate">Last update</dt>
            <dd className="tnum mt-0.5 font-medium text-ink">{clock}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate">Coordinates</dt>
            <dd className="tnum mt-0.5 break-words text-xs font-medium text-ink sm:text-sm">
              {rider.lat.toFixed(4)}, {rider.lon.toFixed(4)}
            </dd>
          </div>
          {summary ? (
            <>
              <div>
                <dt className="text-xs text-slate">Shift deliveries</dt>
                <dd className="tnum mt-0.5 font-medium text-ink">
                  {summary.orders_done}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate">Distance</dt>
                <dd className="tnum mt-0.5 font-medium text-ink">
                  {summary.km.toFixed(1)} km
                </dd>
              </div>
            </>
          ) : null}
        </dl>

        <div className="rounded-panel border border-line bg-mist/40 p-4">
          <div className="mb-1 text-xs font-medium text-slate">
            Last dispatch note
          </div>
          {loadingSummary ? (
            <Skeleton lines={2} />
          ) : (
            <p className="text-sm leading-relaxed text-ink">
              {summary?.last_decision ??
                `Currently ${statusLabel(rider.status).toLowerCase()} in Bengaluru South.`}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
