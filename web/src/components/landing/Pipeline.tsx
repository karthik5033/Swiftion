import { Suspense, lazy } from 'react';
import { Reveal, SectionEyebrow } from './SpotlightCard';

const DotField = lazy(() => import('../three/DotField'));

const LEVERS = [
  { title: 'Smart store choice', note: 'Queue, stock and road time' },
  { title: 'Zero-wait handoff', note: 'Pack done as the rider arrives' },
  { title: 'Pre-rush positioning', note: 'Riders wait where orders will be' },
  { title: 'Last 100 m', note: 'One gate entry per society' },
];

// x-centres of the four lever boxes in the 1000-wide SVG
const XS = [125, 375, 625, 875];

export function Pipeline() {
  return (
    <section className="band relative overflow-hidden" aria-labelledby="pipeline-title">
      <div className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 pt-24 md:pt-32">
        <Reveal className="text-center">
          <SectionEyebrow>The dispatch brain</SectionEyebrow>
          <h2 id="pipeline-title" className="mt-4 text-[32px] sm:text-[44px] lg:text-[52px] font-normal tracking-[-0.04em] leading-[1.05]">
            RushLess takes every <span className="text-gradient-glow">order…</span>
          </h2>
        </Reveal>

        <Reveal delay={0.1} className="relative mt-10 hidden md:block">
          <div className="relative aspect-[1000/520]">
            <svg viewBox="0 0 1000 520" className="absolute inset-0 h-full w-full" aria-hidden="true">
              <defs>
                <filter id="pipe-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="b" />
                  <feMerge>
                    <feMergeNode in="b" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              <g fill="none" strokeLinecap="round" filter="url(#pipe-glow)">
                {XS.map((x, i) => {
                  const inPath = `M500 0 V60 Q500 80 ${x > 500 ? 520 : 480} 80 H${x + (x > 500 ? -20 : 20)} Q${x} 80 ${x} 100 V150`;
                  const outPath = `M${x} 260 V380 Q${x} 410 ${x + (x < 500 ? 30 : -30)} 410 H${500 + (x < 500 ? -12 - i * 6 : 12 + (3 - i) * 6)} Q500 410 500 430 V520`;
                  return (
                    <g key={x}>
                      {[inPath, outPath].map((d, k) => (
                        <g key={k}>
                          <path d={d} stroke="rgb(var(--fg) / 0.14)" strokeWidth="5" strokeDasharray="0.1 7" />
                          <path
                            d={d}
                            stroke="rgb(var(--glow))"
                            strokeWidth="5"
                            strokeDasharray="0.1 7 0.1 7 0.1 7 0.1 140"
                            className="pipe-flow"
                            style={{ animationDelay: `${-i * 0.7 - k * 1.3}s` }}
                          />
                        </g>
                      ))}
                    </g>
                  );
                })}
              </g>
            </svg>

            {LEVERS.map((l, i) => (
              <div
                key={l.title}
                className="absolute -translate-x-1/2 rounded-xl border border-white/15 bg-night-2/90 px-4 py-3.5 text-left backdrop-blur shadow-[0_0_0_1px_rgb(var(--glow)/0.08),0_0_40px_rgb(var(--glow)/0.12)]"
                style={{ left: `${XS[i] / 10}%`, top: `${(150 / 520) * 100}%`, width: '21%', height: `${(110 / 520) * 100}%` }}
              >
                <span className="block h-1.5 w-1.5 rounded-full bg-glow shadow-[0_0_8px_rgb(var(--glow))]" />
                <span className="mt-2 block text-[15px] leading-tight text-fg">{l.title}</span>
                <span className="mt-1 block text-[12px] leading-snug text-haze">{l.note}</span>
              </div>
            ))}
          </div>
        </Reveal>

        <ul className="mt-10 grid gap-3 md:hidden">
          {LEVERS.map((l) => (
            <li key={l.title} className="rounded-xl border border-white/15 bg-night-2 px-4 py-3.5">
              <span className="block text-[15px] text-fg">{l.title}</span>
              <span className="block text-[12px] text-haze">{l.note}</span>
            </li>
          ))}
        </ul>

        <Reveal className="relative z-10 pb-8 pt-6 md:pt-2 text-center">
          <p className="text-[32px] sm:text-[44px] lg:text-[52px] font-normal tracking-[-0.04em] leading-[1.05]">
            …into a <span className="text-gradient-glow">15-minute delivery.</span>
          </p>
          <p className="mx-auto mt-4 max-w-[520px] text-[15px] leading-[1.65] text-haze">
            Re-planned every 15 seconds: PyVRP batches per store, Hungarian matching to riders, and a calibrated ETA window
            that holds 90% of the time.
          </p>
        </Reveal>
      </div>

      <Suspense fallback={null}>
        <DotField className="relative -mt-10 h-[260px] sm:h-[340px] w-full" />
      </Suspense>
    </section>
  );
}
