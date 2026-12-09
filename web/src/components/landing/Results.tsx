import { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { useReducedMotion } from '../three/useReducedMotion';

interface MetricSpec {
  target: number;
  format: (value: number) => string;
  label: string;
}

const METRICS: MetricSpec[] = [
  {
    target: 31,
    format: (v) => `−${Math.round(v)}%`,
    label: 'average delivery time',
  },
  {
    target: 21,
    format: (v) => `+${Math.round(v)} pts`,
    label: 'on-time within 15 min',
  },
  {
    target: 0,
    format: () => '0',
    label: 'speed or break violations',
  },
  {
    target: 2,
    format: (v) => `<${Math.max(1, Math.round(v))} s`,
    label: 'per decision',
  },
];

function CountUpStat({ metric, active, reducedMotion }: { metric: MetricSpec; active: boolean; reducedMotion: boolean }) {
  const [value, setValue] = useState(reducedMotion ? metric.target : 0);

  useEffect(() => {
    if (reducedMotion) {
      setValue(metric.target);
      return;
    }
    if (!active) return;

    let frame = 0;
    const duration = 900;
    const start = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(metric.target * eased);
      if (t < 1) {
        frame = requestAnimationFrame(step);
      }
    };

    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [active, metric.target, reducedMotion]);

  return (
    <div className="pt-6 border-t border-line">
      <div className="text-[40px] sm:text-[48px] lg:text-[56px] font-semibold tracking-[-0.03em] leading-[1.05] text-ink tabular-nums">
        {metric.format(active || reducedMotion ? value : 0)}
      </div>
      <div className="mt-2.5 text-sm sm:text-base text-slate">{metric.label}</div>
    </div>
  );
}

export function Results() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reducedMotion = useReducedMotion();

  return (
    <section className="border-b border-line bg-paper">
      <div ref={ref} className="max-w-[1200px] mx-auto px-6 py-[72px] md:py-[128px]">
        <div className="max-w-[580px]">
          <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
            Measured across 70 reproducible simulation runs
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {METRICS.map((metric) => (
            <CountUpStat
              key={metric.label}
              metric={metric}
              active={inView}
              reducedMotion={reducedMotion}
            />
          ))}
        </div>

        <p className="mt-10 text-sm text-faint max-w-[660px]">
          Average over stress scenarios in the Bengaluru South simulation; normal days improve less.
        </p>
      </div>
    </section>
  );
}
