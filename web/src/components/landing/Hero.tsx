import { Suspense, lazy, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useReducedMotion } from '../three/useReducedMotion';

const CityStoryMap = lazy(() => import('./CityStoryMap'));

// 10-seed evaluation (python -m rushless.evaluate, README / docs/RESULTS.md)
export const SCENARIOS = [
  { name: 'Monsoon evening', from: 32.0, to: 19.9, otFrom: 26.1, otTo: 36.2 },
  { name: 'Stock-out at Koramangala', from: 25.8, to: 11.1, otFrom: 25.6, otTo: 85.8 },
  { name: 'Rider shortage', from: 22.4, to: 15.0, otFrom: 40.5, otTo: 56.5 },
  { name: 'Match night', from: 21.3, to: 14.6, otFrom: 43.4, otTo: 59.5 },
  { name: 'Gated high-rise peak', from: 13.4, to: 11.5, otFrom: 69.3, otTo: 86.8 },
  { name: 'Combined chaos', from: 38.3, to: 24.4, otFrom: 16.8, otTo: 24.0 },
  { name: 'Normal weekday', from: 11.0, to: 10.4, otFrom: 86.1, otTo: 92.6 },
] as const;

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function ScenarioTicker() {
  const reducedMotion = useReducedMotion();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const s = SCENARIOS[i];
  const cut = Math.round((1 - s.to / s.from) * 100);

  useEffect(() => {
    if (paused || reducedMotion) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % SCENARIOS.length), 3200);
    return () => window.clearInterval(id);
  }, [paused, reducedMotion]);

  return (
    <div
      className="mx-auto mt-9 w-full max-w-[520px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] p-1.5 pl-4 backdrop-blur-xl shadow-[0_8px_40px_rgb(0_0_0/0.35)]">
        <button
          type="button"
          onClick={() => setI((v) => (v + 1) % SCENARIOS.length)}
          className="min-w-0 flex-1 text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          aria-label={`Scenario: ${s.name}. Show next scenario`}
        >
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-haze">Scenario</span>
          <span className="block truncate text-[15px] text-fg" aria-live="polite">
            {s.name}
          </span>
        </button>
        <div className="text-right pr-1 tnum" aria-live="polite">
          <span className="block font-mono text-[10px] uppercase tracking-[0.14em] text-haze">Avg minutes</span>
          <span className="text-[15px] text-haze line-through decoration-haze/50">{s.from.toFixed(1)}</span>
          <span className="ml-2 text-[15px] text-fg">{s.to.toFixed(1)}</span>
          <span className="ml-2 text-[13px] text-glow">−{cut}%</span>
        </div>
        <Link
          to="/login"
          aria-label="Open the control room"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-fg text-night transition-transform hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <p className="mt-3 text-[13px] text-haze">Same riders, same 25 km/h cap. Click the scenario to cycle.</p>
    </div>
  );
}

export function Hero() {
  const reducedMotion = useReducedMotion();
  const enter = (delay: number) => ({
    initial: reducedMotion ? false : { opacity: 0, y: 14, filter: 'blur(6px)' },
    animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    transition: { duration: 0.7, delay, ease: EASE },
  });

  return (
    <section className="band relative overflow-hidden pt-28 sm:pt-32">
      {/* soft vertical light, like the photo glow on the reference */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 50% at 50% 0%, rgb(var(--glow) / 0.10), transparent 70%), radial-gradient(40% 30% at 50% 78%, rgb(var(--glow) / 0.08), transparent 70%)',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto max-w-[1200px] px-4 sm:px-6 text-center">
        <motion.h1
          {...enter(0.05)}
          className="mx-auto max-w-[900px] text-[42px] sm:text-[60px] lg:text-[76px] font-normal tracking-[-0.045em] leading-[1.02]"
        >
          Faster deliveries,
          <br />
          <span className="text-gradient-glow">without faster riders.</span>
        </motion.h1>
        <motion.p
          {...enter(0.15)}
          className="mx-auto mt-6 max-w-[560px] text-[16px] sm:text-[17px] leading-[1.6] text-haze"
        >
          RushLess plans dark-store picking, pre-rush rider positioning and society-gate routing across Bengaluru South, so
          orders land sooner at the same road speed.
        </motion.p>
        <motion.div {...enter(0.25)}>
          <ScenarioTicker />
        </motion.div>
        <motion.div {...enter(0.32)} className="mt-6 flex items-center justify-center gap-3">
          <Link
            to="/login"
            className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-5 py-2.5 text-sm text-fg backdrop-blur hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            Open control room
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex items-center rounded-full px-5 py-2.5 text-sm text-haze hover:text-fg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            See how it works
          </a>
        </motion.div>
      </div>

      {/* the live shift on the real map: 3D buildings, H3 demand, riders on real roads */}
      <div className="relative -mt-24 h-[440px] sm:h-[560px] lg:h-[640px]">
        <motion.div
          initial={reducedMotion ? false : { opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.6, delay: 0.2, ease: EASE }}
          className="absolute inset-0"
        >
          <Suspense fallback={null}>
            <CityStoryMap stage={0} night />
          </Suspense>
        </motion.div>
        <div className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-[rgb(var(--night))] to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[rgb(var(--night))] to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-40 bg-gradient-to-r from-[rgb(var(--night))] to-transparent" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-40 bg-gradient-to-l from-[rgb(var(--night))] to-transparent" aria-hidden="true" />
        <div className="absolute bottom-10 left-1/2 z-10 -translate-x-1/2 flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-haze backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-glow animate-pulse-glow" />
          Simulated shift · real Bengaluru South roads
        </div>
      </div>

      {/* scenario strip, in place of a customer-logo row */}
      <div className="relative z-10 border-t border-edge">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-7">
          <p className="text-center text-[13px] text-haze">
            Tested on <span className="text-fg">7 Bengaluru scenarios</span>, 10 seeds each.{' '}
            <span className="text-fg">6 of 7</span> meet the brief, and cost per order is lower in all 7.
          </p>
          <ul className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-4">
            {SCENARIOS.slice(0, 6).map((s) => (
              <li key={s.name} className="text-center">
                <span className="block text-[14px] text-fg/85 truncate">{s.name}</span>
                <span className="block font-mono text-[11px] tracking-[0.06em] text-glow tnum">
                  −{Math.round((1 - s.to / s.from) * 100)}% minutes
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
