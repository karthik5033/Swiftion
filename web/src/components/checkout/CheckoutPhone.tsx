import clsx from 'clsx'
import {
  AlertCircle,
  Check,
  Clock,
  Leaf,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
} from 'lucide-react'
import { Badge, Button, Skeleton } from '../ui'
import type { EtaQuoteResponse } from '../../lib/types'
import { HsrMapThumbnail } from './HsrMapThumbnail'
import { OrderConfirmation } from './OrderConfirmation'

export interface BasketItem {
  id: string
  name: string
  pack: string
  price: number
  qty: number
}

interface CheckoutPhoneProps {
  items: BasketItem[]
  onAdjustQty: (id: string, delta: number) => void
  gateMeet: boolean
  onToggleGateMeet: () => void
  greenSlot: boolean
  onToggleGreenSlot: () => void
  quote: EtaQuoteResponse | null
  loading: boolean
  error: string | null
  onRetry: () => void
  placed: boolean
  timelineStep: number
  onPlaceOrder: () => void
  onResetOrder: () => void
}

export function CheckoutPhone({
  items,
  onAdjustQty,
  gateMeet,
  onToggleGateMeet,
  greenSlot,
  onToggleGreenSlot,
  quote,
  loading,
  error,
  onRetry,
  placed,
  timelineStep,
  onPlaceOrder,
  onResetOrder,
}: CheckoutPhoneProps) {
  const totalCount = items.reduce((sum, item) => sum + item.qty, 0)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
  const deliveryFee = greenSlot ? 0 : 19
  const gateMeetDiscount = gateMeet ? 10 : 0
  const totalPayable = subtotal + deliveryFee - gateMeetDiscount

  const slotOffset = greenSlot ? 4 : 0
  const etaLo = quote ? Math.round(quote.eta_lo) + slotOffset : null
  const etaHi = quote ? Math.round(quote.eta_hi) + slotOffset : null

  return (
    <div className="mx-auto w-full max-w-[360px] rounded-[44px] border-[3px] border-ink bg-ink p-2 shadow-soft">
      <div className="overflow-hidden rounded-[36px] bg-paper">
        <div className="flex items-center justify-between border-b border-line px-4 pb-2.5 pt-3 sm:px-6">
          <span className="tnum text-[11px] font-semibold text-ink">19:08</span>
          <div className="h-3.5 w-20 rounded-full bg-ink" aria-hidden="true" />
          <span className="tnum text-[11px] font-medium text-slate">5G</span>
        </div>

        {placed ? (
          <OrderConfirmation
            etaLo={etaLo}
            etaHi={etaHi}
            gateMeet={gateMeet}
            timelineStep={timelineStep}
            totalCount={totalCount}
            totalPayable={totalPayable}
            quote={quote}
            onResetOrder={onResetOrder}
          />
        ) : (
          <div className="space-y-4 p-4">
            <div className="flex items-center justify-between gap-3 rounded-panel border border-line bg-mist/60 p-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-teal">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Delivery address</span>
                </div>
                <p className="truncate text-sm font-semibold text-ink">HSR Layout, Sector 2</p>
                <p className="text-xs text-slate">Gated tower, Bengaluru 560102</p>
              </div>
              <HsrMapThumbnail />
            </div>

            <div className="rounded-panel border border-line bg-paper p-3.5">
              {loading && !quote ? (
                <div className="space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-7 w-24" />
                  <Skeleton className="h-3.5 w-48" />
                </div>
              ) : error ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-rose">
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Could not load ETA quote</span>
                  </div>
                  <p className="text-xs text-slate">{error}</p>
                  <Button variant="secondary" size="sm" onClick={onRetry} className="min-h-[40px] lg:min-h-0">
                    Retry
                  </Button>
                </div>
              ) : quote && etaLo !== null && etaHi !== null ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate">
                      <Clock className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                      <span>Delivery promise</span>
                    </span>
                    <Badge tone={loading ? 'neutral' : 'teal'}>
                      {loading ? 'Updating' : quote.store}
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="tnum text-[26px] font-normal tracking-[-0.03em] text-ink">
                      {etaLo}–{etaHi} min
                    </span>
                    {greenSlot ? (
                      <span className="text-xs font-medium text-teal">Green slot</span>
                    ) : null}
                  </div>
                  <p className="tnum flex items-center gap-1.5 text-xs text-slate">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal" aria-hidden="true" />
                    <span>{quote.coverage}% of orders arrive in this window</span>
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-slate">No ETA quote available yet.</p>
                  <Button variant="secondary" size="sm" onClick={onRetry} className="min-h-[40px] lg:min-h-0">
                    Retry
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate">
                  Your basket ({totalCount} {totalCount === 1 ? 'item' : 'items'})
                </h3>
                <span className="tnum text-xs font-medium text-ink">₹{subtotal}</span>
              </div>
              <ul className="divide-y divide-line rounded-panel border border-line bg-paper">
                {items.map((item) => {
                  const disableMinus = item.qty === 0 || (totalCount <= 1 && item.qty === 1)
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium text-ink">{item.name}</p>
                        <p className="tnum text-[11px] text-slate">
                          {item.pack}, ₹{item.price}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-control border border-line bg-mist/60 px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => onAdjustQty(item.id, -1)}
                          disabled={disableMinus}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="inline-flex h-10 w-8 items-center justify-center rounded-control text-ink transition-colors hover:bg-paper disabled:opacity-35 lg:h-7 lg:w-7"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="tnum w-4 text-center text-xs font-semibold text-ink">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAdjustQty(item.id, 1)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="inline-flex h-10 w-8 items-center justify-center rounded-control text-ink transition-colors hover:bg-paper lg:h-7 lg:w-7"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3 rounded-panel border border-line bg-mist/50 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="whitespace-nowrap text-xs font-semibold text-ink">
                    Gate-Meet{' '}
                    <span className={clsx('font-medium', gateMeet ? 'text-teal' : 'text-slate')}>
                      · ₹10 off
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate">
                    Meet the rider at the society gate: no lift wait, tighter window
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={gateMeet}
                  aria-label="Meet the rider at the gate"
                  onClick={onToggleGateMeet}
                  className="inline-flex min-h-[40px] min-w-[44px] shrink-0 items-center justify-end"
                >
                  <span
                    aria-hidden="true"
                    className={clsx(
                      'relative inline-flex h-6 w-10 items-center rounded-full transition-colors',
                      gateMeet ? 'bg-teal' : 'bg-line',
                    )}
                  >
                    <span
                      className={clsx(
                        'inline-block h-4 w-4 rounded-full bg-paper transition-transform',
                        gateMeet ? 'translate-x-5' : 'translate-x-1',
                      )}
                    />
                  </span>
                </button>
              </div>

              <button
                type="button"
                role="checkbox"
                aria-checked={greenSlot}
                onClick={onToggleGreenSlot}
                className={clsx(
                  'flex w-full items-center justify-between gap-3 rounded-panel border px-3 py-2.5 text-left transition-colors',
                  greenSlot
                    ? 'border-teal/40 bg-teal-soft/50'
                    : 'border-line bg-paper hover:bg-mist/50',
                )}
              >
                <div className="flex items-center gap-2">
                  <Leaf
                    className={clsx('h-4 w-4 shrink-0', greenSlot ? 'text-teal' : 'text-slate')}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      Green slot: +4 min, free delivery
                    </p>
                    <p className="text-[11px] text-slate">
                      Batches with nearby HSR Sector 2 orders
                    </p>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={clsx(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded border',
                    greenSlot
                      ? 'border-teal bg-teal text-paper'
                      : 'border-faint bg-paper text-transparent',
                  )}
                >
                  <Check className="h-3 w-3" />
                </span>
              </button>
            </div>

            <div className="space-y-2.5 border-t border-line pt-3">
              <div className="flex items-center justify-between text-xs text-slate">
                <span>Delivery fee</span>
                <span className="tnum font-medium text-ink">
                  {deliveryFee === 0 ? 'Free' : `₹${deliveryFee}`}
                </span>
              </div>
              {gateMeetDiscount > 0 ? (
                <div className="flex items-center justify-between text-xs text-slate">
                  <span>Gate-Meet discount</span>
                  <span className="tnum font-medium text-teal">−₹{gateMeetDiscount}</span>
                </div>
              ) : null}
              <Button
                variant="primary"
                size="lg"
                className="w-full justify-between"
                disabled={!quote || Boolean(error)}
                onClick={onPlaceOrder}
              >
                <span>Place order</span>
                <span className="tnum font-semibold">₹{totalPayable}</span>
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-center pb-2.5 pt-1" aria-hidden="true">
          <div className="h-1 w-28 rounded-full bg-line" />
        </div>
      </div>
    </div>
  )
}
