import { Suspense, lazy, useState } from 'react';
import { SceneSkeleton } from '../three/SceneSkeleton';

const EtaCone = lazy(() => import('../three/EtaCone'));

export function PromiseSection() {
  const [gateMeet, setGateMeet] = useState(false);

  const etaWindow = gateMeet ? '9-12 min' : '9-14 min';

  return (
    <section className="border-b border-line bg-paper">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] md:py-[128px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6">
            <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
              Honest promises instead of fake countdowns
            </h2>
            <p className="mt-4 text-base leading-[1.6] text-slate">
              Every customer sees a split-conformal ETA interval calibrated for 90% coverage on real store queue, rain, and gate conditions. When a customer meets the rider at the society gate, vertical lift dwell drops out and the promise narrows immediately.
            </p>

            <div className="mt-8 rounded-[12px] border border-line bg-mist/60 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-xs text-faint">Customer checkout quote</div>
                  <div className="mt-1 text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
                    Arriving in {etaWindow}
                  </div>
                  <div className="mt-1 text-sm text-teal tabular-nums">
                    {gateMeet
                      ? '90% calibrated interval, ₹10 Gate-Meet credit applied'
                      : '90% calibrated interval, doorstep tower delivery'}
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={gateMeet}
                  onClick={() => setGateMeet((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-3 px-4 py-2.5 rounded-[6px] border border-line bg-paper hover:bg-mist transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal"
                >
                  <span className="text-sm font-medium text-ink">Gate-Meet</span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      gateMeet ? 'bg-teal' : 'bg-line'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-paper transition-transform ${
                        gateMeet ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-[300px] sm:h-[380px] rounded-[20px] border border-line bg-mist/50 relative overflow-hidden">
              <Suspense fallback={<SceneSkeleton />}>
                <EtaCone narrow={gateMeet} />
              </Suspense>
              <div className="absolute left-4 bottom-4 px-3 py-1.5 rounded-[6px] bg-paper/90 border border-line text-xs text-slate tabular-nums">
                {gateMeet ? 'Narrowed cone: gate handoff' : 'Standard cone: gate + lift dwell'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
