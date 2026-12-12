import clsx from 'clsx'
import { Check, RotateCcw } from 'lucide-react'
import { Badge, Button } from '../ui'
import type { EtaQuoteResponse } from '../../lib/types'

export const ORDER_TIMELINE_STEPS = [
  { label: 'Packed', detail: 'Picked and sealed at the dark store' },
  { label: 'Rider assigned', detail: 'Just-in-time handoff matched to prep finish' },
  { label: 'On the way', detail: 'Riding optimized Bengaluru South route' },
  { label: 'At your gate', detail: 'Arrived at HSR Layout, Sector 2' },
] as const

interface OrderConfirmationProps {
  etaLo: number | null
  etaHi: number | null
  gateMeet: boolean
  timelineStep: number
  totalCount: number
  totalPayable: number
  quote: EtaQuoteResponse | null
  onResetOrder: () => void
}

export function OrderConfirmation({
  etaLo,
  etaHi,
  gateMeet,
  timelineStep,
  totalCount,
  totalPayable,
  quote,
  onResetOrder,
}: OrderConfirmationProps) {
  return (
    <div className="space-y-5 p-5">
      <div className="space-y-1.5 rounded-panel border border-teal/25 bg-teal-soft/50 p-4">
        <div className="flex items-center justify-between gap-2">
          <Badge tone="teal">Order confirmed</Badge>
          {etaLo !== null && etaHi !== null ? (
            <span className="tnum text-xs font-semibold text-teal">
              {etaLo}–{etaHi} min
            </span>
          ) : null}
        </div>
        <p className="text-sm font-semibold text-ink">
          Delivering to HSR Layout, Sector 2
        </p>
        <p className="text-xs text-slate">
          {gateMeet
            ? 'Gate-Meet active: rider meets you at society gate.'
            : 'Doorstep tower handover.'}
        </p>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold text-slate">Live order progress</h3>
        <ol className="space-y-0">
          {ORDER_TIMELINE_STEPS.map((step, index) => {
            const done = index < timelineStep
            const current = index === timelineStep
            const isLast = index === ORDER_TIMELINE_STEPS.length - 1
            return (
              <li key={step.label} className="relative flex gap-3 pb-5 last:pb-0">
                {!isLast ? (
                  <span
                    aria-hidden="true"
                    className={clsx(
                      'absolute left-[11px] top-6 h-[calc(100%-16px)] w-[2px]',
                      done ? 'bg-teal' : 'bg-line',
                    )}
                  />
                ) : null}
                <span
                  className={clsx(
                    'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                    done
                      ? 'border-teal bg-teal text-paper'
                      : current
                        ? 'border-teal bg-teal-soft text-teal'
                        : 'border-line bg-paper text-faint',
                  )}
                >
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
                </span>
                <div className="pt-0.5">
                  <p
                    className={clsx(
                      'text-sm font-medium leading-tight',
                      done || current ? 'text-ink' : 'text-faint',
                    )}
                  >
                    {step.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate">{step.detail}</p>
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="rounded-panel border border-line bg-mist p-3 text-xs text-slate">
        <div className="flex items-center justify-between">
          <span>{totalCount} items</span>
          <span className="tnum font-semibold text-ink">₹{totalPayable}</span>
        </div>
        {quote ? <p className="mt-1 text-faint">Dispatched from {quote.store}</p> : null}
      </div>

      <Button variant="secondary" className="min-h-[40px] w-full" onClick={onResetOrder}>
        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Edit basket &amp; options</span>
      </Button>
    </div>
  )
}
