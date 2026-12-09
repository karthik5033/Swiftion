import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { ChaosPanel } from '../../components/map/ChaosPanel'
import { KpiStrip } from '../../components/map/KpiStrip'
import { LiveControlsPanel } from '../../components/map/LiveControlsPanel'
import { LiveMap } from '../../components/map/LiveMap'
import { MapLegend } from '../../components/map/MapLegend'
import { WhyDrawer } from '../../components/map/WhyDrawer'
import {
  buildDeliveryLinks,
  buildRiderTrails,
  formatSimClock,
  mergeStores,
  updatePositionHistory,
  updateRiderLastStores,
  type ChaosEvent,
  type RiderLastStoreMap,
  type RiderPositionHistory,
  type SelectedEntity,
} from '../../components/map/live-utils'
import { Button, EmptyState, useToast } from '../../components/ui'
import { api, openLive } from '../../lib/api'
import { useSim } from '../../lib/sim-context'
import type {
  ChaosKind,
  LiveTick,
  MetaResponse,
} from '../../lib/types'

export function Live() {
  const { scenario, seed } = useSim()
  const { toast } = useToast()

  const [meta, setMeta] = useState<MetaResponse | null>(null)
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(4)
  const [connected, setConnected] = useState(false)
  const [socketError, setSocketError] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  const [showSwiftion, setShowSwiftion] = useState(true)
  const [showBaseline, setShowBaseline] = useState(true)

  const [swiftionFrame, setSwiftionFrame] = useState<LiveTick | null>(null)
  const [baselineFrame, setBaselineFrame] = useState<LiveTick | null>(null)
  const [swiftionHistory, setSwiftionHistory] = useState<RiderPositionHistory>({})
  const [baselineHistory, setBaselineHistory] = useState<RiderPositionHistory>({})
  const [riderLastStores, setRiderLastStores] = useState<RiderLastStoreMap>({})
  const [chaosEvents, setChaosEvents] = useState<ChaosEvent[]>([])
  const [selected, setSelected] = useState<SelectedEntity | null>(null)

  const socketRef = useRef<WebSocket | null>(null)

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
    setSwiftionFrame(null)
    setBaselineFrame(null)
    setSwiftionHistory({})
    setBaselineHistory({})
    setRiderLastStores({})
    setChaosEvents([])
    setSelected(null)
    setSocketError(false)
    setPlaying(true)
  }, [scenario, seed])

  useEffect(() => {
    if (!playing) {
      setConnected(false)
      return
    }

    let closedByClient = false
    let receivedFrame = false
    let errored = false

    const ws = openLive(scenario, seed, speed)
    socketRef.current = ws
    setSocketError(false)

    ws.onopen = () => {
      if (closedByClient) return
      setConnected(true)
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
        receivedFrame = true
        if (frame.fleet === 'swiftion') {
          setSwiftionFrame(frame)
          setSwiftionHistory((prev) => updatePositionHistory(prev, frame.riders))
          setRiderLastStores((prev) =>
            updateRiderLastStores(prev, frame.riders, frame.stores),
          )
        } else if (frame.fleet === 'baseline') {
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
      if (!receivedFrame || errored) {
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
  }, [scenario, seed, speed, playing, retryCount])

  const tSeconds = swiftionFrame?.t ?? baselineFrame?.t ?? 0

  const handleTogglePlay = useCallback(() => {
    setSocketError(false)
    setPlaying((prev) => !prev)
  }, [])

  const handleRetry = useCallback(() => {
    setSocketError(false)
    setPlaying(true)
    setRetryCount((n) => n + 1)
  }, [])

  const handleTriggerChaos = useCallback(
    (kind: ChaosKind, label: string) => {
      const ws = socketRef.current
      if (!ws || ws.readyState !== WebSocket.OPEN) return
      ws.send(JSON.stringify({ chaos: kind }))
      const { clock } = formatSimClock(tSeconds)
      const entry: ChaosEvent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kind,
        message: `${label} started at ${clock}`,
      }
      setChaosEvents((prev) => [entry, ...prev].slice(0, 6))
      toast({
        title: `${label} event sent`,
        description: `Live shock active at ${clock}`,
        tone: 'amber',
      })
    },
    [tSeconds, toast],
  )

  const stores = useMemo(
    () => mergeStores(meta?.stores ?? [], swiftionFrame?.stores ?? []),
    [meta?.stores, swiftionFrame?.stores],
  )

  const swiftionTrails = useMemo(
    () => buildRiderTrails(swiftionHistory, swiftionFrame?.riders ?? []),
    [swiftionHistory, swiftionFrame?.riders],
  )

  const baselineTrails = useMemo(
    () => buildRiderTrails(baselineHistory, baselineFrame?.riders ?? []),
    [baselineHistory, baselineFrame?.riders],
  )

  const deliveryLinks = useMemo(
    () =>
      buildDeliveryLinks(
        swiftionFrame?.riders ?? [],
        swiftionFrame?.orders ?? [],
        riderLastStores,
      ),
    [swiftionFrame?.riders, swiftionFrame?.orders, riderLastStores],
  )

  const latestSelectedRider = useMemo(() => {
    if (selected?.kind !== 'rider') return undefined
    return swiftionFrame?.riders.find((r) => r.id === selected.rider.id)
  }, [selected, swiftionFrame?.riders])

  const latestSelectedOrder = useMemo(() => {
    if (selected?.kind !== 'order') return undefined
    return swiftionFrame?.orders.find((o) => o.id === selected.order.id)
  }, [selected, swiftionFrame?.orders])

  return (
    <div className="relative h-full w-full overflow-hidden bg-mist">
      <LiveMap
        floodSpots={meta?.flood_spots ?? []}
        stores={stores}
        orders={swiftionFrame?.orders ?? []}
        swiftionRiders={swiftionFrame?.riders ?? []}
        baselineRiders={baselineFrame?.riders ?? []}
        swiftionTrails={swiftionTrails}
        baselineTrails={baselineTrails}
        deliveryLinks={deliveryLinks}
        showSwiftion={showSwiftion}
        showBaseline={showBaseline}
        onSelectEntity={setSelected}
      />

      <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="pointer-events-auto w-full md:w-[272px]">
          <LiveControlsPanel
            tSeconds={tSeconds}
            playing={playing}
            connected={connected}
            speed={speed}
            showSwiftion={showSwiftion}
            showBaseline={showBaseline}
            onTogglePlay={handleTogglePlay}
            onSpeedChange={setSpeed}
            onToggleSwiftion={() => setShowSwiftion((v) => !v)}
            onToggleBaseline={() => setShowBaseline((v) => !v)}
          />
        </div>

        <div className="pointer-events-auto w-full md:w-[292px]">
          <ChaosPanel
            disabled={!connected || !playing}
            events={chaosEvents}
            onTriggerChaos={handleTriggerChaos}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex flex-col items-center gap-2.5">
        <div className="flex w-full max-w-[1040px] justify-start">
          <div className="pointer-events-auto">
            <MapLegend />
          </div>
        </div>
        <div className="pointer-events-auto w-full max-w-[1040px]">
          <KpiStrip
            swiftionKpi={swiftionFrame?.kpi ?? null}
            baselineKpi={baselineFrame?.kpi ?? null}
          />
        </div>
      </div>

      {socketError ? (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-paper/75 p-6 backdrop-blur-[2px]">
          <EmptyState
            icon={<WifiOff className="h-5 w-5" aria-hidden="true" />}
            title="Live stream disconnected"
            description="Start the backend with: uvicorn app:app --port 8000"
            action={<Button onClick={handleRetry}>Retry</Button>}
            className="w-full max-w-md bg-paper shadow-soft"
          />
        </div>
      ) : null}

      <WhyDrawer
        selected={selected}
        latestRider={latestSelectedRider}
        latestOrder={latestSelectedOrder}
        scenario={scenario}
        seed={seed}
        tSeconds={tSeconds}
        onClose={() => setSelected(null)}
      />
    </div>
  )
}
