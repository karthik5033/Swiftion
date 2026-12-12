import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, WifiOff } from 'lucide-react'
import { ChaosPanel } from '../../components/map/ChaosPanel'
import { KpiStrip } from '../../components/map/KpiStrip'
import { LiveControlsPanel } from '../../components/map/LiveControlsPanel'
import { LiveMap } from '../../components/map/LiveMap'
import { MapLegend } from '../../components/map/MapLegend'
import { WhyDrawer } from '../../components/map/WhyDrawer'
import { DispatchFeed, type FeedItem } from '../../components/map/DispatchFeed'
import {
  buildRiderTrails,
  SCENARIO_WINDOW_SECONDS,
  formatSimClock,
  mergeStores,
  remainingRoutes,
  updatePositionHistory,
  updateRouteCache,
  type ChaosEvent,
  type RouteCache,
  type RiderPositionHistory,
  type SelectedEntity,
} from '../../components/map/live-utils'
import { Button, EmptyState, Tabs, useToast } from '../../components/ui'
import { api, openLive } from '../../lib/api'
import type { LiveConnection, LiveSetup } from '../../lib/live'
import { useSim } from '../../lib/sim-context'
import type {
  ChaosKind,
  LiveTick,
  MetaResponse,
} from '../../lib/types'

const PREFS_KEY = 'rushless:prefs'
const DEFAULT_SPEED = 4

function readStoredSpeed(): number {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY)
    if (!raw) return DEFAULT_SPEED
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object') {
      const speed = (parsed as { speed?: unknown }).speed
      if (speed === 2 || speed === 4 || speed === 8) {
        return speed
      }
    }
  } catch {
    // Ignore malformed JSON or unavailable storage
  }
  return DEFAULT_SPEED
}

export function Live() {
  const { scenario, seed, plan, setPlan } = useSim()
  const cursor = useRef(0)
  const disruptions = useRef<LiveSetup['chaos']>([])
  const [restart, setRestart] = useState(0)
  const { toast } = useToast()

  const [meta, setMeta] = useState<MetaResponse | null>(null)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState<number>(readStoredSpeed)
  const [connected, setConnected] = useState(false)
  const [socketError, setSocketError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const [showRushLess, setShowRushLess] = useState(true)
  const [showBaseline, setShowBaseline] = useState(true)

  const [rushlessFrame, setRushLessFrame] = useState<LiveTick | null>(null)
  const [baselineFrame, setBaselineFrame] = useState<LiveTick | null>(null)
  const [rushlessHistory, setRushLessHistory] = useState<RiderPositionHistory>({})
  const [baselineHistory, setBaselineHistory] = useState<RiderPositionHistory>({})
  const [feed, setFeed] = useState<FeedItem[]>([])
  const rushlessRoutesRef = useRef<RouteCache>(new Map())
  const baselineRoutesRef = useRef<RouteCache>(new Map())
  const [chaosEvents, setChaosEvents] = useState<ChaosEvent[]>([])
  const [selected, setSelected] = useState<SelectedEntity | null>(null)
  const [mobileTab, setMobileTab] = useState<'controls' | 'chaos' | 'feed' | 'kpis'>('controls')
  const [mobileSheetOpen, setMobileSheetOpen] = useState(true)

  const socketRef = useRef<LiveConnection | null>(null)

  useEffect(() => {
    let active = true
    api
      .meta()
      .then((res) => {
        if (active) setMeta(res)
      })
      .catch(() => {
        // Map still renders; flood spots and static store names populate when backend is available.
      })
    return () => {
      active = false
    }
  }, [retryCount])

  useEffect(() => {
    cursor.current = 0
    disruptions.current = []
    setRushLessFrame(null)
    setBaselineFrame(null)
    setRushLessHistory({})
    setBaselineHistory({})
    setFeed([])
    rushlessRoutesRef.current = new Map()
    baselineRoutesRef.current = new Map()
    setChaosEvents([])
    setSelected(null)
    setSocketError(false)
    setPlaying(true)
  }, [scenario, seed, restart, plan])

  useEffect(() => {
    if (!playing) {
      setConnected(false)
      return
    }

    let closedByClient = false
    let receivedFrame = false
    let errored = false

    const ws = openLive(scenario, seed, speed, {
      from_t: cursor.current,
      chaos: [...disruptions.current],
      playback: plan?.playback,
    })
    socketRef.current = ws
    setSocketError(false)

    ws.onopen = () => {
      if (closedByClient) return
      setSocketError(false)
    }

    ws.onmessage = (event) => {
      if (closedByClient) return
      try {
        const frame = JSON.parse(String(event.data)) as LiveTick & {
          detail?: string
        }
        if (frame.detail) {
          errored = true
          setSocketError(true)
          return
        }
        if (!receivedFrame) setConnected(true)
        receivedFrame = true
        if (frame.fleet === 'rushless') {
          cursor.current = frame.t / 60
          for (const { index, t } of frame.applied ?? []) {
            if (!disruptions.current[index]) continue
            disruptions.current[index] = { ...disruptions.current[index], t }
            setChaosEvents((events) => events.map((event) =>
              event.index === index ? { ...event, minute: t } : event,
            ))
          }
          updateRouteCache(rushlessRoutesRef.current, frame.riders)
          setRushLessFrame(frame)
          setRushLessHistory((prev) => updatePositionHistory(prev, frame.riders))
          const events = frame.events ?? []
          if (events.length > 0) {
            setFeed((prev) =>
              [
                ...events
                  .slice()
                  .reverse()
                  .map((e, i) => ({ id: `${e.t}-${e.rider}-${i}`, ...e })),
                ...prev,
              ].slice(0, 30),
            )
          }
        } else if (frame.fleet === 'baseline') {
          updateRouteCache(baselineRoutesRef.current, frame.riders)
          setBaselineFrame(frame)
          setBaselineHistory((prev) => updatePositionHistory(prev, frame.riders))
        }
      } catch {
        // Ignore malformed WebSocket frames
      }
    }

    ws.onerror = () => {
      errored = true
    }

    ws.onclose = () => {
      if (socketRef.current === ws) {
        socketRef.current = null
      }
      setConnected(false)
      if (closedByClient) return
      if (!receivedFrame || errored || cursor.current * 60 < SCENARIO_WINDOW_SECONDS) {
        setSocketError(true)
      } else {
        setPlaying(false)
      }
    }

    return () => {
      closedByClient = true
      if (socketRef.current === ws) {
        socketRef.current = null
      }
      if (
        ws.readyState === WebSocket.OPEN ||
        ws.readyState === WebSocket.CONNECTING
      ) {
        ws.close()
      }
    }
  }, [scenario, seed, speed, playing, retryCount, restart, plan])

  const tSeconds = rushlessFrame?.t ?? baselineFrame?.t ?? 0

  const handleSeek = useCallback((minute: number) => {
    cursor.current = minute
    setSelected(null)
    setFeed([])
    setRushLessHistory({})
    setBaselineHistory({})
    setBaselineFrame(null)
    setRushLessFrame(null)
    setPlaying(true)
    setRetryCount((n) => n + 1)
  }, [])

  const handleRestart = useCallback(() => setRestart((n) => n + 1), [])

  const handleTogglePlay = useCallback(() => {
    if (cursor.current * 60 >= SCENARIO_WINDOW_SECONDS) {
      handleSeek(0)
      return
    }
    setSocketError(false)
    setPlaying((prev) => !prev)
  }, [handleSeek])

  const handleRetry = useCallback(() => {
    setSocketError(false)
    setPlaying(true)
    setRetryCount((n) => n + 1)
  }, [])

  const handleTriggerChaos = useCallback(
    (kind: ChaosKind, label: string) => {
      const ws = socketRef.current
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      if (disruptions.current.length >= 20) return
      disruptions.current.push({ kind, t: cursor.current })
      ws.send(JSON.stringify({ chaos: kind }))
      const { clock } = formatSimClock(tSeconds)
      const entry: ChaosEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind,
        index: disruptions.current.length - 1,
        minute: cursor.current,
        message: label,
      }
      setChaosEvents((prev) => [entry, ...prev])
      toast({
        title: `${label} event sent`,
        description: `Live shock active at ${clock}`,
        tone: 'amber',
      })
    },
    [tSeconds, toast],
  )

  const stores = useMemo(
    () => mergeStores(meta?.stores ?? [], rushlessFrame?.stores ?? []),
    [meta?.stores, rushlessFrame?.stores],
  )

  const rushlessTrails = useMemo(
    () => buildRiderTrails(rushlessHistory, rushlessFrame?.riders ?? []),
    [rushlessHistory, rushlessFrame?.riders],
  )

  const baselineTrails = useMemo(
    () => buildRiderTrails(baselineHistory, baselineFrame?.riders ?? []),
    [baselineHistory, baselineFrame?.riders],
  )

  // the route cache refs are updated in the same handler that sets these frames
  const rushlessRoutes = useMemo(
    () => remainingRoutes(rushlessFrame?.riders ?? [], rushlessRoutesRef.current),
    [rushlessFrame?.riders],
  )
  const baselineRoutes = useMemo(
    () => remainingRoutes(baselineFrame?.riders ?? [], baselineRoutesRef.current),
    [baselineFrame?.riders],
  )

  const latestSelectedRider = useMemo(() => {
    if (selected?.kind !== 'rider') return undefined
    return rushlessFrame?.riders.find((r) => r.id === selected.rider.id)
  }, [selected, rushlessFrame?.riders])

  const latestSelectedOrder = useMemo(() => {
    if (selected?.kind !== 'order') return undefined
    return rushlessFrame?.orders.find((o) => o.id === selected.order.id)
  }, [selected, rushlessFrame?.orders])

  return (
    <div className="relative h-full w-full overflow-hidden bg-mist">
      <LiveMap
        floodSpots={meta?.flood_spots ?? []}
        stores={stores}
        orders={rushlessFrame?.orders ?? []}
        rushlessRiders={rushlessFrame?.riders ?? []}
        baselineRiders={baselineFrame?.riders ?? []}
        rushlessTrails={rushlessTrails}
        baselineTrails={baselineTrails}
        rushlessRoutes={rushlessRoutes}
        baselineRoutes={baselineRoutes}
        showRushLess={showRushLess}
        showBaseline={showBaseline}
        onSelectEntity={setSelected}
      />

      <div className="pointer-events-none absolute inset-x-4 top-4 z-10 hidden gap-3 md:flex md:items-start md:justify-between">
        <div className="pointer-events-auto max-h-[calc(100dvh-290px)] w-[272px] overflow-y-auto">
          <LiveControlsPanel
            tSeconds={tSeconds}
            playing={playing}
            connected={connected}
            speed={speed}
            showRushLess={showRushLess}
            showBaseline={showBaseline}
            onSeek={handleSeek}
            onRestart={handleRestart}
            plan={plan}
            onClearPlan={() => setPlan(null)}
            onTogglePlay={handleTogglePlay}
            onSpeedChange={setSpeed}
            onToggleRushLess={() => setShowRushLess((v) => !v)}
            onToggleBaseline={() => setShowBaseline((v) => !v)}
          />
        </div>

        <div className="pointer-events-auto flex max-h-[calc(100dvh-290px)] w-[320px] flex-col gap-3 overflow-y-auto">
          <ChaosPanel
            disabled={!connected || !playing || chaosEvents.length >= 20}
            events={chaosEvents}
            onTriggerChaos={handleTriggerChaos}
          />
          <DispatchFeed
            items={feed}
            onSelectRider={(id) => {
              const rider = rushlessFrame?.riders.find((r) => r.id === id)
              if (rider) setSelected({ kind: 'rider', rider })
            }}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 hidden flex-col items-center gap-2.5 md:flex">
        <div className="flex w-full max-w-[1040px] justify-start">
          <div className="pointer-events-auto">
            <MapLegend />
          </div>
        </div>
        <div className="pointer-events-auto w-full max-w-[1040px]">
          <KpiStrip
            rushlessKpi={rushlessFrame?.kpi ?? null}
            baselineKpi={baselineFrame?.kpi ?? null}
          />
        </div>
      </div>

      <section
        aria-label="Live control panels"
        className="absolute inset-x-0 bottom-0 z-20 flex flex-col rounded-t-panel border-t border-line bg-paper/95 shadow-soft backdrop-blur-sm md:hidden"
      >
        <div className="flex items-center gap-2 px-4 py-2">
          <Tabs
            items={[
              { id: 'controls', label: 'Controls' },
              {
                id: 'chaos',
                label: 'Chaos',
                badge: chaosEvents.length > 0 ? chaosEvents.length : undefined,
              },
              { id: 'feed', label: 'Decisions' },
              { id: 'kpis', label: 'KPIs' },
            ]}
            value={mobileTab}
            onChange={(id) => {
              setMobileTab(id as 'controls' | 'chaos' | 'feed' | 'kpis')
              setMobileSheetOpen(true)
            }}
            className="min-w-0 flex-1 [&>button]:min-h-[40px] [&>button]:flex-1 [&>button]:justify-center [&>button]:px-2"
          />
          <button
            type="button"
            onClick={() => setMobileSheetOpen((open) => !open)}
            aria-expanded={mobileSheetOpen}
            aria-label={mobileSheetOpen ? 'Collapse bottom panel' : 'Expand bottom panel'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line bg-paper text-slate hover:bg-mist hover:text-ink"
          >
            {mobileSheetOpen ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileSheetOpen ? (
          <div className="max-h-[46dvh] space-y-3 overflow-y-auto border-t border-line px-4 py-3">
            {mobileTab === 'controls' ? (
              <>
                <LiveControlsPanel
                  tSeconds={tSeconds}
                  playing={playing}
                  connected={connected}
                  speed={speed}
                  showRushLess={showRushLess}
                  showBaseline={showBaseline}
                  onSeek={handleSeek}
                  onRestart={handleRestart}
                  plan={plan}
                  onClearPlan={() => setPlan(null)}
                  onTogglePlay={handleTogglePlay}
                  onSpeedChange={setSpeed}
                  onToggleRushLess={() => setShowRushLess((v) => !v)}
                  onToggleBaseline={() => setShowBaseline((v) => !v)}
                  className="border-0 bg-transparent p-0 shadow-none backdrop-blur-none"
                />
                <div className="border-t border-line pt-3">
                  <MapLegend className="border-0 bg-transparent p-0 shadow-none backdrop-blur-none" />
                </div>
              </>
            ) : mobileTab === 'chaos' ? (
              <ChaosPanel
                disabled={!connected || !playing || chaosEvents.length >= 20}
                events={chaosEvents}
                onTriggerChaos={handleTriggerChaos}
                className="border-0 bg-transparent p-0 shadow-none backdrop-blur-none"
              />
            ) : mobileTab === 'feed' ? (
              <DispatchFeed
                items={feed}
                className="border-0 bg-transparent p-0 shadow-none backdrop-blur-none"
              />
            ) : (
              <KpiStrip
                rushlessKpi={rushlessFrame?.kpi ?? null}
                baselineKpi={baselineFrame?.kpi ?? null}
                className="border-0 bg-transparent p-0 shadow-none backdrop-blur-none"
              />
            )}
          </div>
        ) : null}
      </section>

      {socketError ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-paper/75 p-4 backdrop-blur-[2px] sm:p-6">
          <EmptyState
            icon={<WifiOff className="h-5 w-5" aria-hidden="true" />}
            title="Live stream disconnected"
            description="Check your connection and retry to resume from the last displayed minute."
            action={
              <Button onClick={handleRetry} className="min-h-[40px] lg:min-h-0">
                Retry
              </Button>
            }
            className="w-full max-w-md bg-paper p-6 shadow-soft sm:p-8"
          />
        </div>
      ) : null}

      <WhyDrawer
        selected={selected}
        latestRider={latestSelectedRider}
        latestOrder={latestSelectedOrder}
        tSeconds={tSeconds}
        onClose={() => setSelected(null)}
      />
    </div>
  )
}
