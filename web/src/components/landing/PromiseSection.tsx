import { useState } from 'react';
import { EtaWindow } from './EtaWindow';
import { Reveal, SectionEyebrow } from './SpotlightCard';

// Held-out results and gain-based feature importance from backend/rushless/data/eta_conformal.json
const STATS = [
  { value: '90.3%', label: 'of 19,485 held-out deliveries arrived inside the quoted window' },
  { value: '2.1 min', label: 'mean error of the centre estimate' },
  { value: '8.5 min', label: 'average window width, narrower when Gate-Meet is on' },
];
const FACTORS = [
  { label: 'Road time to the door', w: 1 },
  { label: 'Free riders nearby', w: 0.917 },
  { label: "Rider's approach to the store", w: 0.437 },
  { label: 'Gated society (gate + lift)', w: 0.316 },
  { label: 'Time until the bag is packed', w: 0.273 },
  { label: 'Orders per free rider', w: 0.19 },
];

const TRACK_MIN = 4;
const TRACK_MAX = 20;
const pct = (m: number) => ((m - TRACK_MIN) / (TRACK_MAX - TRACK_MIN)) * 100;
const EASE = 'cubic-bezier(0.77, 0, 0.175, 1)';

export function PromiseSection() {
  const [gateMeet, setGateMeet] = useState(false);
  const lo = 9;
  const hi = gateMeet ? 12 : 14;

  return (
    <section className="bg-night">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 md:py-32">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <SectionEyebrow>Calibrated ETA</SectionEyebrow>
          <h2 className="mt-3 text-[32px] sm:text-[36px] lg:text-[48px] font-normal tracking-[-0.035em] leading-[1.08] text-gradient">
            Honest promises
            <br className="hidden sm:block" />{' '}
            <span className="text-gradient-glow">instead of fake countdowns</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.65] text-haze">
            Customers see a time window, not a single number. The window is set so that 9 in 10 orders land
            inside it, and you can check that below against deliveries the model never saw.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="mt-12">
          <div className="overflow-hidden rounded-2xl border border-edge bg-night-2 shadow-[0_1px_2px_rgb(0_0_0/0.04)]">
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* what the customer sees */}
              <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-edge p-6 sm:p-8">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">01 · What the customer sees</div>

                <div className="mt-5 rounded-2xl border border-edge bg-night p-5">
                  <div className="flex items-center justify-between text-[12px] text-haze">
                    <span>HSR Sector 2 · 6 items</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-glow" /> Live quote
                    </span>
                  </div>
                  <div className="mt-3 text-[30px] sm:text-[34px] font-normal tracking-[-0.035em] text-fg tnum">
                    Arriving in{' '}
                    <span className="text-glow">
                      {lo}–{hi} min
                    </span>
                  </div>

                  {/* the window on a minute track */}
                  <div className="relative mt-5 h-2 rounded-full bg-fg/10">
                    <div
                      className="absolute inset-y-0 rounded-full bg-glow"
                      style={{
                        left: `${pct(lo)}%`,
                        width: `${pct(hi) - pct(lo)}%`,
                        transition: `width 520ms ${EASE}`,
                      }}
                    />
                  </div>
                  <div className="mt-2 flex justify-between text-[11px] text-haze tnum">
                    <span>{TRACK_MIN} min</span>
                    <span>{TRACK_MAX} min</span>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={gateMeet}
                    onClick={() => setGateMeet((v) => !v)}
                    className="mt-5 flex w-full items-center justify-between gap-4 rounded-xl border border-edge bg-night-2 px-4 py-3 text-left transition-colors hover:bg-fg/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                  >
                    <span>
                      <span className="block text-sm text-fg">Meet the rider at the gate · ₹10 off</span>
                      <span className="block text-[12px] text-haze">
                        {gateMeet ? 'Lift wait removed, so the window narrows' : 'Doorstep delivery includes gate and lift wait'}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
                        gateMeet ? 'bg-glow' : 'bg-fg/15'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 rounded-full bg-night transition-transform duration-200 ${
                          gateMeet ? 'translate-x-[18px]' : 'translate-x-[3px]'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                <div className="mt-6">
                  <div className="text-[13px] text-fg">What moves the quote</div>
                  <p className="mt-1 text-[12px] text-haze">Top inputs of the LightGBM ETA model, by importance.</p>
                  <ul className="mt-3 space-y-2.5">
                    {FACTORS.map((f) => (
                      <li key={f.label} className="grid grid-cols-[1fr_96px] items-center gap-3 text-[13px]">
                        <span className="truncate text-fg/85">{f.label}</span>
                        <span className="h-1.5 rounded-full bg-fg/10">
                          <span className="block h-full rounded-full bg-glow" style={{ width: `${f.w * 100}%` }} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* what actually happened */}
              <div className="lg:col-span-7 flex flex-col p-6 sm:p-8">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">02 · What actually happened</div>
                <p className="mt-2 max-w-[460px] text-[13px] leading-relaxed text-haze">
                  100 deliveries spread the way the held-out test turned out. Green dots arrived inside the quoted
                  window, grey ones outside it.
                </p>
                <div className="mt-4 min-h-[280px] flex-1">
                  <EtaWindow lo={lo} hi={hi} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 border-t border-edge">
              {STATS.map((s, i) => (
                <div key={s.value} className={`p-6 sm:p-7 ${i > 0 ? 'border-t sm:border-t-0 sm:border-l border-edge' : ''}`}>
                  <div className={`text-[28px] font-normal tracking-[-0.03em] tnum ${i === 0 ? 'text-glow' : 'text-fg'}`}>
                    {s.value}
                  </div>
                  <div className="mt-1 text-[13px] leading-snug text-haze">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
