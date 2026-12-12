import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react'
import { AlertCircle, Bike, RefreshCw, Search } from 'lucide-react'
import clsx from 'clsx'
import { statusBadgeTone, statusLabel } from '../../components/map/live-utils'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  type SelectOption,
} from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import { useSim } from '../../lib/sim-context'
import type { RiderSummary } from '../../lib/types'
import { RiderDrawer, RiderMeter } from './RiderDrawer'

function RidersSkeleton() {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
        <Skeleton className="h-9 sm:w-72" />
        <Skeleton className="h-9 sm:w-44" />
      </div>
      <div className="space-y-3 p-6">
        {Array.from({ length: 8 }).map((_, idx) => (
          <Skeleton key={idx} className="h-9 w-full" />
        ))}
      </div>
    </Card>
  )
}

export function Riders() {
  const { scenario, seed } = useSim()
  const [runNonce, setRunNonce] = useState(0)

  const [riders, setRiders] = useState<RiderSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedRider, setSelectedRider] = useState<RiderSummary | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError(null)
    setSelectedRider(null)

    api
      .riders(scenario, seed)
      .then((data) => {
        if (!active) return
        setRiders(data)
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (!active) return
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to load rider roster. Please try again.'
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

  const statusOptions = useMemo<SelectOption[]>(() => {
    const unique = Array.from(new Set(riders.map((r) => r.status))).sort()
    return [
      { value: 'all', label: 'All statuses' },
      ...unique.map((status) => ({ value: status, label: statusLabel(status) })),
    ]
  }, [riders])

  const filteredRiders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return riders.filter((rider) => {
      if (statusFilter !== 'all' && rider.status !== statusFilter) return false
      if (!q) return true
      return (
        rider.id.toLowerCase().includes(q) ||
        rider.last_decision.toLowerCase().includes(q) ||
        statusLabel(rider.status).toLowerCase().includes(q)
      )
    })
  }, [riders, searchQuery, statusFilter])

  const summary = useMemo(() => {
    const onShift = riders.filter((r) => r.status !== 'offline')
    const orders = onShift.map((r) => r.orders_done)
    const total = orders.reduce((a, b) => a + b, 0)
    return {
      onShift: onShift.length,
      offline: riders.length - onShift.length,
      breaks: riders.filter((r) => r.status === 'break').length,
      avgOrders: onShift.length ? total / onShift.length : 0,
      minOrders: orders.length ? Math.min(...orders) : 0,
      maxOrders: orders.length ? Math.max(...orders) : 0,
      avgKm: onShift.length ? onShift.reduce((a, r) => a + r.km, 0) / onShift.length : 0,
    }
  }, [riders])

  const handleRowKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTableRowElement>, rider: RiderSummary) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setSelectedRider(rider)
      }
    },
    [],
  )

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Riders</h2>
            <Badge tone="neutral" className="tnum">Seed {seed}</Badge>
            {!loading && !error ? (
              <Badge tone="neutral" className="tnum">{riders.length} riders</Badge>
            ) : null}
          </div>
          <p className="text-sm text-slate">
            Fleet status, fatigue safety caps, workload fairness, and latest dispatch decisions.
          </p>
        </div>

        <Button variant="secondary" onClick={handleRetry} disabled={loading} className="min-h-[40px] self-start lg:min-h-0">
          <RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </header>

      {loading ? (
        <RidersSkeleton />
      ) : error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
          title="Could not load riders"
          description={error}
          action={<Button variant="primary" onClick={handleRetry} className="min-h-[40px] lg:min-h-0">Retry</Button>}
        />
      ) : riders.length === 0 ? (
        <EmptyState
          icon={<Bike className="h-5 w-5" aria-hidden="true" />}
          title="No riders in this simulation"
          description="Try selecting another scenario or seed, or refresh to re-run."
          action={
            <Button variant="secondary" onClick={handleRetry} className="min-h-[40px] lg:min-h-0">
              Retry
            </Button>
          }
        />
      ) : (
        <>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'On shift', value: `${summary.onShift}`, sub: summary.offline ? `${summary.offline} logged off` : 'whole fleet', filter: 'all' },
            { label: 'On mandatory break', value: `${summary.breaks}`, sub: '10 min after 2 h riding', filter: 'break' },
            { label: 'Orders per rider', value: summary.avgOrders.toFixed(1), sub: `range ${summary.minOrders}–${summary.maxOrders}`, filter: null },
            { label: 'Distance per rider', value: `${summary.avgKm.toFixed(0)} km`, sub: 'this evening', filter: null },
            { label: 'Speed-cap breaches', value: '0', sub: 'hard 25 km/h limit', filter: null },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              disabled={!t.filter}
              onClick={() => t.filter && setStatusFilter(t.filter)}
              className={clsx(
                'rounded-panel border border-line bg-paper p-4 text-left transition-colors',
                t.filter ? 'hover:border-faint hover:bg-mist/40' : 'cursor-default',
                t.filter && statusFilter === t.filter && t.filter !== 'all' ? 'border-teal bg-teal-soft/30' : '',
              )}
            >
              <div className="text-xs text-slate">{t.label}</div>
              <div className="tnum mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">{t.value}</div>
              <div className="mt-0.5 text-xs text-faint">{t.sub}</div>
            </button>
          ))}
        </div>
        <Card padding="none" className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative w-full sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint"
                  aria-hidden="true"
                />
                <Input
                  aria-label="Search riders"
                  placeholder="Search rider ID or decision..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="h-10 pl-9 lg:h-9"
                />
              </div>

              <Select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                options={statusOptions}
                wrapperClassName="w-full sm:w-48"
                className="h-10 lg:h-9"
              />
            </div>

            <p className="tnum text-xs text-slate">
              Showing {filteredRiders.length} of {riders.length}
            </p>
          </div>

          {filteredRiders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Bike className="h-5 w-5" aria-hidden="true" />}
                title="No riders match these filters"
                description="Try clearing the search text or choosing another rider status."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('')
                      setStatusFilter('all')
                    }}
                    className="min-h-[40px] lg:min-h-0"
                  >
                    Clear filters
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-mist/60 text-xs font-medium text-slate">
                    <th scope="col" className="px-4 py-3">Rider</th>
                    <th scope="col" className="px-4 py-3">Status</th>
                    <th scope="col" className="px-4 py-3">Fatigue</th>
                    <th scope="col" className="px-4 py-3 text-right">Orders</th>
                    <th scope="col" className="px-4 py-3 text-right">km</th>
                    <th scope="col" className="px-4 py-3 text-right">Hours</th>
                    <th scope="col" className="px-4 py-3">Fairness</th>
                    <th scope="col" className="max-w-[260px] px-4 py-3">Last decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredRiders.map((rider) => {
                    const isSelected = selectedRider?.id === rider.id
                    return (
                      <tr
                        key={rider.id}
                        tabIndex={0}
                        onClick={() => setSelectedRider(rider)}
                        onKeyDown={(event) => handleRowKeyDown(event, rider)}
                        className={clsx(
                          'cursor-pointer transition-colors hover:bg-mist/50 focus-visible:bg-mist/60 focus-visible:outline-offset-[-2px]',
                          isSelected ? 'bg-teal-soft/25' : undefined,
                        )}
                      >
                        <td className="tnum whitespace-nowrap px-4 py-3 font-medium text-ink">{rider.id}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge tone={statusBadgeTone(rider.status)}>
                            {statusLabel(rider.status)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <RiderMeter kind="fatigue" value={rider.fatigue} compact />
                        </td>
                        <td className="tnum px-4 py-3 text-right font-medium text-ink">
                          {rider.orders_done}
                        </td>
                        <td className="tnum px-4 py-3 text-right text-slate">
                          {rider.km.toFixed(1)}
                        </td>
                        <td className="tnum px-4 py-3 text-right text-slate">
                          {rider.hours.toFixed(2)}
                        </td>
                        <td className="px-4 py-3">
                          <RiderMeter kind="fairness" value={rider.fairness} compact />
                        </td>
                        <td
                          className="max-w-[260px] px-4 py-3 text-slate"
                          title={rider.last_decision}
                        >
                          <div className="line-clamp-2 max-w-[260px] whitespace-normal leading-snug">
                            {rider.last_decision}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        </>
      )}

      <RiderDrawer rider={selectedRider} onClose={() => setSelectedRider(null)} />
    </div>
  )
}
