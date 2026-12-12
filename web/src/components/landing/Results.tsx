import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { animate, useMotionValue } from 'framer-motion';
import { api } from '../../lib/api';
import type { SimCompareResult } from '../../lib/types';
import { useReducedMotion } from '../three/useReducedMotion';
import { Skeleton } from '../ui/Skeleton';
import { ResultsChart } from './ResultsChart';
import { Reveal, SectionEyebrow, SpotlightCard } from './SpotlightCard';

type ScenarioId = 'monsoon_evening' | 'stockout_store2' | 'match_night';

interface ScenarioOption {
  id: ScenarioId;
  label: string;
}

interface ScenarioSummary {
  baselineAvgMin: number;
  rushlessAvgMin: number;
  baselineP90Min: number;
  rushlessP90Min: number;
  avgPct: number;
  onTimePts: number;
  costPct: number;
  source: 'live' | 'fallback';
}

const SCENARIOS: readonly ScenarioOption[] = [
  { id: 'monsoon_evening', label: 'Monsoon evening' },
  { id: 'stockout_store2', label: 'Store stock-out' },
  { id: 'match_night', label: 'Match night' },
];

const FALLBACK_RESULTS: Record<ScenarioId, ScenarioSummary> = {
  monsoon_evening: {
    baselineAvgMin: 36.7,
    rushlessAvgMin: 28.6,
    baselineP90Min: 58.4,
    rushlessP90Min: 44.2,
    avgPct: -22,
    onTimePts: 31,
    costPct: -8,
    source: 'fallback',
  },
  stockout_store2: {
    baselineAvgMin: 27.2,
    rushlessAvgMin: 13.6,
    baselineP90Min: 49.8,
    rushlessP90Min: 21.4,
    avgPct: -50,
    onTimePts: 41.6,
    costPct: -10,
    source: 'fallback',
  },
  match_night: {
    baselineAvgMin: 27.4,
    rushlessAvgMin: 21.0,
    baselineP90Min: 45.6,
    rushlessP90Min: 33.2,
    avgPct: -24,
    onTimePts: 30,
    costPct: -7,
    source: 'fallback',
  },
};

const FETCH_TIMEOUT_MS = 4000;
const SEED = 7;

function toLiveSummary(res: SimCompareResult): ScenarioSummary {
  return {
    baselineAvgMin: res.baseline.kpi.avg_min,
    rushlessAvgMin: res.rushless.kpi.avg_min,
    baselineP90Min: res.baseline.kpi.p90_min,
    rushlessP90Min: res.rushless.kpi.p90_min,
    avgPct: res.delta.avg_pct,
    onTimePts: res.delta.on_time_pts,
    costPct: res.delta.cost_pct,
    source: 'live',
  };
}

function formatSignedPct(value: number): string {
  const rounded = Math.round(value);
  if (Object.is(rounded, -0) || rounded === 0) return '0%';
  return rounded > 0 ? `+${rounded}%` : `${rounded}%`;
}

function formatSignedPts(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  if (Object.is(rounded, -0) || rounded === 0) return '0 pts';
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return rounded > 0 ? `+${text} pts` : `${text} pts`;
}

function formatOneDecimal(value: number): string {
  return value.toFixed(1);
}

function AnimatedValue({
  value,
  format,
  reducedMotion,
}: {
  value: number;
  format: (n: number) => string;
  reducedMotion: boolean;
}) {
  const motionValue = useMotionValue(reducedMotion ? value : 0);
  const [display, setDisplay] = useState(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion) {
      motionValue.set(value);
      setDisplay(value);
      return;
    }

    const controls = animate(motionValue, value, {
      duration: 0.9,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplay(latest),
    });

    return () => controls.stop();
  }, [value, reducedMotion, motionValue]);

  return <>{format(display)}</>;
}

function ResultsSkeleton() {
  return (
    <div className="mt-10 space-y-8" aria-busy="true" aria-label="Loading simulation results">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="rounded-2xl p-6 border border-edge bg-night-2 space-y-3">
            <Skeleton className="h-10 w-32 bg-fg/10" />
            <Skeleton className="h-4 w-44 bg-fg/10" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-edge bg-night-2 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-4 w-48 bg-fg/10" />
          <Skeleton className="h-4 w-28 bg-fg/10" />
        </div>
        <Skeleton className="h-[168px] w-full bg-fg/10" />
      </div>
    </div>
  );
}

export function Results() {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('monsoon_evening');
  const [cache, setCache] = useState<Partial<Record<ScenarioId, ScenarioSummary>>>({});
  const inFlightRef = useRef<Set<ScenarioId>>(new Set());
  const mountedRef = useRef(true);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;

    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [inView]);

  useEffect(() => {
    if (!inView) return;
    if (cache[selectedScenario]) return;
    if (inFlightRef.current.has(selectedScenario)) return;

    const scenario = selectedScenario;
    inFlightRef.current.add(scenario);
    let settled = false;

    const timeoutId = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      inFlightRef.current.delete(scenario);
      if (!mountedRef.current) return;
      setCache((prev) =>
        prev[scenario] ? prev : { ...prev, [scenario]: FALLBACK_RESULTS[scenario] },
      );
    }, FETCH_TIMEOUT_MS);

    api
      .simCompare({ scenario, seed: SEED })
      .then((res) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        inFlightRef.current.delete(scenario);
        if (!mountedRef.current) return;
        setCache((prev) => ({
          ...prev,
          [scenario]: toLiveSummary(res),
        }));
      })
      .catch(() => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        inFlightRef.current.delete(scenario);
        if (!mountedRef.current) return;
        setCache((prev) =>
          prev[scenario] ? prev : { ...prev, [scenario]: FALLBACK_RESULTS[scenario] },
        );
      });
  }, [inView, selectedScenario, cache]);

  const activeResult = cache[selectedScenario];

  return (
    <section className="bg-night">
      <div ref={ref} className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 md:py-32">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <SectionEyebrow>Benchmarks</SectionEyebrow>
          <h2 className="mt-3 text-[32px] sm:text-[36px] lg:text-[48px] font-normal tracking-[-0.035em] leading-[1.08] text-gradient">
            Measured on the same seeded demand
            <br className="hidden sm:block" />{' '}
            <span className="text-gradient-glow">for both fleets</span>
          </h2>

          <div
            role="tablist"
            aria-label="Simulation scenario"
            className="mt-8 inline-flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-edge bg-night-2 p-1 shadow-[0_1px_2px_rgb(0_0_0/0.04)]"
          >
            {SCENARIOS.map((item) => {
              const active = item.id === selectedScenario;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedScenario(item.id)}
                  className={clsx(
                    'min-h-[36px] rounded-xl px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow',
                    active
                      ? 'bg-night text-fg border border-edge'
                      : 'text-haze hover:text-fg border border-transparent',
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </Reveal>

        {activeResult ? (
          <>
            <Reveal delay={0.08} className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              <SpotlightCard className="p-6">
                <div className="text-[32px] sm:text-[38px] lg:text-[44px] font-normal tracking-[-0.03em] leading-[1.05] text-fg tabular-nums">
                  <AnimatedValue
                    value={activeResult.avgPct}
                    format={formatSignedPct}
                    reducedMotion={reducedMotion}
                  />
                </div>
                <div className="mt-2.5 text-sm sm:text-base text-haze">
                  average delivery time
                </div>
              </SpotlightCard>

              <SpotlightCard className="p-6">
                <div className="text-[32px] sm:text-[38px] lg:text-[44px] font-normal tracking-[-0.03em] leading-[1.05] text-glow tabular-nums">
                  <AnimatedValue
                    value={activeResult.onTimePts}
                    format={formatSignedPts}
                    reducedMotion={reducedMotion}
                  />
                </div>
                <div className="mt-2.5 text-sm sm:text-base text-haze">
                  on-time within 15 min
                </div>
              </SpotlightCard>

              <SpotlightCard className="p-6">
                <div className="text-[32px] sm:text-[38px] lg:text-[44px] font-normal tracking-[-0.03em] leading-[1.05] text-fg tabular-nums">
                  <AnimatedValue
                    value={activeResult.costPct}
                    format={formatSignedPct}
                    reducedMotion={reducedMotion}
                  />
                </div>
                <div className="mt-2.5 text-sm sm:text-base text-haze">
                  cost per order
                </div>
              </SpotlightCard>

              <SpotlightCard className="p-6">
                <div className="text-[28px] sm:text-[32px] xl:text-[34px] font-normal tracking-[-0.03em] leading-[1.1] tabular-nums whitespace-nowrap">
                  <span className="text-haze">
                    <AnimatedValue
                      value={activeResult.baselineAvgMin}
                      format={formatOneDecimal}
                      reducedMotion={reducedMotion}
                    />
                  </span>
                  <span className="mx-1.5 font-normal text-haze/60" aria-hidden="true">
                    →
                  </span>
                  <span className="text-glow">
                    <AnimatedValue
                      value={activeResult.rushlessAvgMin}
                      format={formatOneDecimal}
                      reducedMotion={reducedMotion}
                    />
                  </span>
                  <span className="ml-1.5 text-sm sm:text-base font-normal text-haze">
                    min
                  </span>
                </div>
                <div className="mt-2.5 text-sm sm:text-base text-haze">
                  baseline to RushLess average
                </div>
              </SpotlightCard>
            </Reveal>

            <ResultsChart
              className="mt-6"
              baselineAvg={activeResult.baselineAvgMin}
              rushlessAvg={activeResult.rushlessAvgMin}
              baselineP90={activeResult.baselineP90Min}
              rushlessP90={activeResult.rushlessP90Min}
              reducedMotion={reducedMotion}
            />

            <p className="mt-6 text-sm text-haze/80 max-w-[660px]">
              {activeResult.source === 'live'
                ? 'Live from the simulator, seed 7, same demand for both fleets.'
                : 'Sample numbers. Start the backend for live results.'}
            </p>
          </>
        ) : (
          <ResultsSkeleton />
        )}
      </div>
    </section>
  );
}
