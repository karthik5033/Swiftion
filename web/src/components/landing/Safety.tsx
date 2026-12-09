import { ShieldCheck, Info } from 'lucide-react';

const SAFETY_POINTS = [
  'Hard speed caps match Bengaluru urban traffic limits and drop by 30% during monsoon rain.',
  'Mandatory 15-minute rest breaks every 3 hours cannot be overridden by surge queues.',
  'Repositioned riders wait inside dark-store rest areas instead of idling on roadsides.',
  'Fatigue-aware routing penalises consecutive active time when nearby riders have lower load.',
] as const;

const ORDER_REASONS = [
  'You are 400 m from HSR Store 2, the closest available rider to the loading bay.',
  'The basket finishes packing in 75 seconds, matching your arrival time with zero wait.',
  'It pairs with a second drop in Tower B of Sobha Classic so one gate check serves both orders.',
  'Your shift fatigue score (0.28) is lower than two riders who completed back-to-back monsoon loops.',
] as const;

export function Safety() {
  return (
    <section id="safety" className="border-b border-line bg-paper">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] md:py-[128px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-6">
            <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
              Safety caps built into the solver, not a policy slide
            </h2>
            <p className="mt-4 text-base leading-[1.6] text-slate">
              Speed is never an optimisation variable. Every dispatch decision respects shift limits and logs a plain-language reason in the spirit of the Karnataka Gig Workers Act, 2025.
            </p>

            <ul className="mt-7 space-y-3.5">
              {SAFETY_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm sm:text-base leading-[1.55] text-ink">
                  <ShieldCheck className="w-5 h-5 text-teal shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-[12px] border border-line bg-mist/60 p-4 sm:p-7">
              <div className="rounded-[12px] border border-line bg-paper p-4 sm:p-6 shadow-soft">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-[6px] bg-teal-soft text-teal flex items-center justify-center">
                      <Info className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-base font-semibold text-ink">Why did I get this order?</h3>
                      <p className="text-xs text-slate tabular-nums">Order SW-4819, HSR Store 2</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-[6px] bg-teal-soft text-teal text-xs font-medium">
                    Verified safe
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 px-3.5 rounded-[8px] bg-mist/70 border border-line text-xs">
                  <div>
                    <div className="text-faint">Rider</div>
                    <div className="mt-0.5 font-medium text-ink">Ramesh K.</div>
                  </div>
                  <div>
                    <div className="text-faint">Fatigue index</div>
                    <div className="mt-0.5 font-medium text-ink tabular-nums">0.28 (low)</div>
                  </div>
                  <div>
                    <div className="text-faint">Speed cap</div>
                    <div className="mt-0.5 font-medium text-ink tabular-nums">24 km/h</div>
                  </div>
                </div>

                <ul className="mt-5 space-y-2.5">
                  {ORDER_REASONS.map((reason) => (
                    <li key={reason} className="flex items-start gap-2.5 text-sm leading-[1.55] text-slate">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal shrink-0 mt-2" aria-hidden="true" />
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 pt-4 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs text-faint">
                  <span>Next mandatory break in 1 h 42 m</span>
                  <span className="tabular-nums">Decision log #99412</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
