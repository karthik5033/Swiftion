import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw, Store as StoreIcon } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Badge, Button, Card, EmptyState, Skeleton } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import { useSim } from '../../lib/sim-context'
import type { StoreSummary } from '../../lib/types'

interface StoreTooltipPayloadItem {
  payload?: StoreSummary
}

interface StoreTooltipProps {
  active?: boolean
  payload?: readonly StoreTooltipPayloadItem[]
}

function normalizeAlerts(alerts: StoreSummary['stock_alerts']): string[] {
  return Array.isArray(alerts) ? alerts : []
}

function isMobileStore(store: StoreSummary): boolean {
  return Boolean(store.mobile) || store.pickers === null || store.pickers === 99
}

function formatPickers(store: StoreSummary): string {
  return isMobileStore(store) ? 'No picking' : String(store.pickers)
}

function StoreOrdersTooltip({ active, payload }: StoreTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  const store = payload[0]?.payload
  if (!store) return null

  const alerts = normalizeAlerts(store.stock_alerts)

  return (
    <div className="rounded-control border border-line bg-paper px-3 py-2 text-xs shadow-soft">
      <p className="mb-1.5 font-medium text-ink">{store.name}</p>
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate">Orders this evening</span>
          <span className="tnum font-medium text-ink">{store.orders_today}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate">Pickers</span>
          <span className="tnum font-medium text-ink">{formatPickers(store)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-slate">Stock alerts</span>
          <span className="tnum font-medium text-ink">{alerts.length}</span>
        </div>
      </div>
    </div>
  )
}

function StoresSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Card key={idx} className="space-y-4">
            <Skeleton className="h-5 w-40" />
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
            <Skeleton className="h-6 w-32" />
          </Card>
        ))}
      </div>
      <Card className="space-y-4">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-[220px] w-full" />
      </Card>
    </div>
  )
}

export function Stores() {
  const { scenario, seed } = useSim()
  const [runNonce, setRunNonce] = useState(0)

  const [stores, setStores] = useState<StoreSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)

    api
      .stores(scenario, seed)
      .then((data) => {
        if (!active) return
        setStores(data)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!active) return
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to load store telemetry. Please try again.'
        setError(msg)
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [scenario, seed, runNonce])

  const handleRetry = useCallback(() => {
    setRunNonce((n) => n + 1)
  }, [])

  const maxPeakQueue = stores.reduce(
    (max, store) => Math.max(max, Number.isFinite(store.peak_queue) ? store.peak_queue : 0),
    0,
  )

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Stores</h2>
            <Badge tone="neutral" className="tnum">
              Seed {seed}
            </Badge>
            {!loading && !error ? (
              <Badge tone="neutral" className="tnum">
                {stores.length} locations
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-slate">
            Dark-store picker queues, stock alerts, waiting riders, and fulfilled order volume.
          </p>
          <p className="text-xs text-slate">
            Figures cover the whole evening peak for the selected scenario.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={handleRetry}
          disabled={loading}
          className="min-h-[40px] self-start lg:min-h-0"
        >
          <RefreshCw
            className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </Button>
      </header>

      {loading ? (
        <StoresSkeleton />
      ) : error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
          title="Could not load stores"
          description={error}
          action={
            <Button variant="primary" onClick={handleRetry} className="min-h-[40px] lg:min-h-0">
              Retry
            </Button>
          }
        />
      ) : stores.length === 0 ? (
        <EmptyState
          icon={<StoreIcon className="h-5 w-5" aria-hidden="true" />}
          title="No store data available"
          description="Run a simulation to inspect dark-store queues and order throughput."
          action={
            <Button variant="secondary" onClick={handleRetry} className="min-h-[40px] lg:min-h-0">
              Retry
            </Button>
          }
        />
      ) : (
        <>
          <section
            aria-label="Dark store panels"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            {stores.map((store) => {
              const alerts = normalizeAlerts(store.stock_alerts)
              const mobileStore = isMobileStore(store)
              const avgQueue = Number.isFinite(store.avg_queue) ? store.avg_queue : 0
              const peakQueue = Number.isFinite(store.peak_queue) ? store.peak_queue : 0
              const barPct =
                maxPeakQueue > 0 ? Math.min(100, Math.max(0, (avgQueue / maxPeakQueue) * 100)) : 0

              return (
                <Card key={store.id} className="flex flex-col justify-between gap-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold text-ink">{store.name}</h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="neutral" className="tnum">
                          {store.id}
                        </Badge>
                        {mobileStore ? <Badge tone="teal">Mobile depot</Badge> : null}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 rounded-panel border border-line bg-mist/50 p-3.5">
                    <dl className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-xs text-slate">Orders this evening</dt>
                        <dd className="tnum mt-0.5 text-lg font-semibold text-ink">
                          {store.orders_today}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate">Pickers</dt>
                        <dd
                          className={
                            mobileStore
                              ? 'mt-1 text-sm font-semibold text-ink'
                              : 'tnum mt-0.5 text-lg font-semibold text-ink'
                          }
                        >
                          {formatPickers(store)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate">Peak queue</dt>
                        <dd className="tnum mt-0.5 text-lg font-semibold text-ink">
                          {peakQueue}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-slate">Avg queue</dt>
                        <dd className="tnum mt-0.5 text-lg font-semibold text-ink">
                          {avgQueue.toFixed(1)}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-xs text-slate">Peak riders waiting</dt>
                        <dd className="tnum mt-0.5 text-lg font-semibold text-ink">
                          {store.riders_waiting}
                        </dd>
                      </div>
                    </dl>

                    <div className="space-y-1.5 border-t border-line pt-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate">Avg queue vs max peak</span>
                        <span className="tnum font-medium text-ink">
                          {avgQueue.toFixed(1)} / {maxPeakQueue}
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full bg-line"
                        role="progressbar"
                        aria-label={`Average queue ${avgQueue.toFixed(1)} relative to largest peak queue ${maxPeakQueue}`}
                        aria-valuenow={avgQueue}
                        aria-valuemin={0}
                        aria-valuemax={maxPeakQueue}
                      >
                        <div
                          className="h-full rounded-full bg-teal transition-[width] duration-300"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-line pt-3">
                    <div className="text-xs font-medium text-slate">Stock alerts</div>
                    {alerts.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {alerts.map((alert) => (
                          <Badge key={alert} tone="amber">
                            {alert}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-faint">All SKUs in stock</p>
                    )}
                  </div>
                </Card>
              )
            })}
          </section>

          <Card className="min-w-0 p-4 sm:p-6">
            <div className="mb-4 space-y-1">
              <h3 className="text-base font-semibold text-ink">Orders per store</h3>
              <p className="text-xs text-slate">
                Completed evening-peak orders fulfilled from each dark store and micro-depot.
              </p>
            </div>
            <div className="tnum w-full min-w-0" style={{ height: 220 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stores}
                  barCategoryGap="28%"
                  margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
                >
                  <CartesianGrid stroke="#E3E5E1" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#5B626B', fontSize: 12 }}
                    axisLine={{ stroke: '#E3E5E1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#5B626B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={44}
                    allowDecimals={false}
                  />
                  <Tooltip
                    content={<StoreOrdersTooltip />}
                    cursor={{ fill: '#F5F6F4', fillOpacity: 0.7 }}
                  />
                  <Bar
                    dataKey="orders_today"
                    name="Orders this evening"
                    fill="#0F6E68"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={44}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
