import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { CheckoutPhone, type BasketItem } from '../../components/checkout/CheckoutPhone'
import { Badge, Button, Card, EmptyState, Skeleton, useToast } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import { useSim } from '../../lib/sim-context'
import type { EtaQuoteRequest, EtaQuoteResponse } from '../../lib/types'

const HSR_LAT = 12.912
const HSR_LON = 77.641

const INITIAL_BASKET: BasketItem[] = [
  { id: 'milk', name: 'Nandini GoodLife Milk', pack: '500 ml', price: 28, qty: 1 },
  { id: 'bread', name: 'Artisanal Sourdough', pack: '400 g', price: 75, qty: 1 },
  { id: 'tomato', name: 'Farm Tomatoes', pack: '500 g', price: 32, qty: 1 },
  { id: 'coffee', name: 'Filter Coffee Powder', pack: '200 g', price: 145, qty: 1 },
]

function splitExplanation(text: string): string[] {
  return text
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter(Boolean)
}

export function Checkout() {
  const { scenario, seed } = useSim()
  const { toast } = useToast()

  const [items, setItems] = useState<BasketItem[]>(INITIAL_BASKET)
  const [gateMeet, setGateMeet] = useState(false)
  const [greenSlot, setGreenSlot] = useState(false)
  const [retryNonce, setRetryNonce] = useState(0)

  const [result, setResult] = useState<{
    request: EtaQuoteRequest
    quote?: EtaQuoteResponse
    error?: string
  } | null>(null)
  const [placed, setPlaced] = useState(false)
  const [timelineStep, setTimelineStep] = useState(0)

  const request = useMemo<EtaQuoteRequest>(() => ({
    lat: HSR_LAT,
    lon: HSR_LON,
    items: items.flatMap((item) => Array.from({ length: item.qty }, () => item.id)),
    gate_meet: gateMeet,
    green_slot: greenSlot,
    seed,
    scenario,
  }), [items, gateMeet, greenSlot, seed, scenario])

  // Only the exact basket and settings that produced a quote can be confirmed.
  const current = placed || result?.request === request ? result : null
  const quote = current?.quote ?? null
  const error = current?.error ?? null
  const loading = current === null
  const totalCount = request.items.length

  useEffect(() => {
    if (placed) return
    const controller = new AbortController()
    // Coalesce rapid edits before starting the expensive simulation.
    const timer = window.setTimeout(async () => {
      try {
        const quote = await api.etaQuote(request, controller.signal)
        if (!controller.signal.aborted) setResult({ request, quote })
      } catch (err: unknown) {
        if (controller.signal.aborted) return
        const error = err instanceof ApiError ? err.message : 'Unable to fetch ETA quote from the backend.'
        setResult({ request, error })
      }
    }, 200)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [request, placed, retryNonce])

  const retry = () => {
    setResult(null)
    setRetryNonce((n) => n + 1)
  }

  useEffect(() => {
    if (!placed) {
      setTimelineStep(0)
      return
    }
    if (!quote || timelineStep >= quote.steps.length - 1) return
    const delay = quote.steps[timelineStep + 1].minute - quote.steps[timelineStep].minute
    const timer = window.setTimeout(() => setTimelineStep(timelineStep + 1), Math.max(600, delay * 300))
    return () => window.clearTimeout(timer)
  }, [placed, timelineStep, quote])

  const handleAdjustQty = useCallback((id: string, delta: number) => {
    setItems((prev) => {
      const currentTotal = prev.reduce((sum, item) => sum + item.qty, 0)
      return prev.map((item) => {
        if (item.id !== id) return item
        const nextQty = item.qty + delta
        if (nextQty < 0) return item
        if (delta < 0 && currentTotal <= 1) return item
        return { ...item, qty: nextQty }
      })
    })
  }, [])

  const explanationLines = useMemo(() => {
    if (!quote?.explanation) return []
    return splitExplanation(quote.explanation)
  }, [quote])


  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-[26px] font-normal tracking-[-0.03em] text-ink">
          Checkout demo
        </h2>
        <p className="text-sm text-slate">
          Customer checkout view backed by live conformal ETA quotes and Gate-Meet society batching.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex justify-center">
          <CheckoutPhone
            items={items}
            onAdjustQty={handleAdjustQty}
            gateMeet={gateMeet}
            onToggleGateMeet={() => setGateMeet((prev) => !prev)}
            greenSlot={greenSlot}
            onToggleGreenSlot={() => setGreenSlot((prev) => !prev)}
            quote={quote}
            loading={loading}
            error={error}
            onRetry={retry}
            placed={placed}
            timelineStep={timelineStep}
            onPlaceOrder={() => {
              if (!quote) return
              setPlaced(true)
              toast({
                title: 'Order placed',
                description: `Promise ${Math.round(quote.eta_lo)}–${Math.round(quote.eta_hi)} min from ${quote.store}`,
                tone: 'teal',
              })
            }}
            onResetOrder={() => { setResult(null); setPlaced(false) }}
          />
        </div>

        <aside className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-medium tracking-[-0.01em] text-ink">Quote explanation</h3>
              <Badge tone={gateMeet ? 'teal' : 'neutral'}>
                {gateMeet ? 'Gate-Meet on' : 'Gate-Meet off'}
              </Badge>
            </div>

            {loading && !quote ? (
              <Skeleton lines={4} />
            ) : error ? (
              <EmptyState
                icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
                title="Quote unavailable"
                description={error}
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={retry}
                    className="min-h-[40px] lg:min-h-0"
                  >
                    Retry
                  </Button>
                }
                className="p-5"
              />
            ) : quote ? (
              <div className="space-y-4">
                <dl className="grid grid-cols-2 gap-3 rounded-panel border border-line bg-mist/60 p-3 text-xs">
                  <div>
                    <dt className="text-slate">Assigned store</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{quote.store}</dd>
                  </div>
                  <div>
                    <dt className="text-slate">Promise window</dt>
                    <dd className="tnum mt-0.5 font-semibold text-teal">
                      {Math.round(quote.eta_lo)}–
                      {Math.round(quote.eta_hi)} min
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate">Basket items</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{totalCount}</dd>
                  </div>
                  <div>
                    <dt className="text-slate">Target coverage</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{quote.coverage}%</dd>
                  </div>
                </dl>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate">
                    Dispatch reasons from quote
                  </h4>
                  {explanationLines.length > 0 ? (
                    <ul className="space-y-2">
                      {explanationLines.map((line, index) => (
                        <li
                          key={index}
                          className="flex items-start gap-2 text-sm leading-relaxed text-ink"
                        >
                          <CheckCircle2
                            className="mt-1 h-3.5 w-3.5 shrink-0 text-teal"
                            aria-hidden="true"
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate">
                      Assigned to the fastest store-to-gate path for HSR Layout, Sector 2.
                    </p>
                  )}
                  <p className="text-xs text-slate">
                    {gateMeet
                      ? 'Gate-Meet reduces modeled tower handover time from four minutes to one.'
                      : 'Toggle Gate-Meet to compare delivery estimates for the same basket.'}
                  </p>
                </div>
              </div>
            ) : (
              <EmptyState
                title="No quote loaded"
                description="Request an ETA quote for the current basket."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={retry}
                    className="min-h-[40px] lg:min-h-0"
                  >
                    Retry
                  </Button>
                }
                className="p-5"
              />
            )}
          </Card>

          <Card tone="mist" className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-teal" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-ink">
                How the window is computed
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate">
              A LightGBM model trained on simulated deliveries reads 18 live signals (pack time at
              the chosen store, road time, free riders, queue, rain, gated tower, Gate-Meet) and
              predicts the 5th and 95th percentile delivery time. Split conformal calibration on
              held-out days widens that band just enough for 90% coverage, and an adaptive
              correction keeps it honest as tonight&apos;s deliveries complete.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  )
}
