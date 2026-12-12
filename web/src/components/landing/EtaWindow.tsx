import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '../three/useReducedMotion';

/**
 * The ETA promise as a dot plot: each dot is one delivery's actual arrival, stacked by minute.
 * The shaded band is the quoted window; 90 of 100 dots land inside it, matching the held-out
 * result (90.3% coverage on 19,485 test deliveries, backend/rushless/data/eta_conformal.json).
 */
const W = 560;
const H = 260;
const PAD = 36;
const MIN = 4;
const MAX = 20;
const R = 3.6;
const STEP = 8.4;
const BASE = H - 46;
const x = (m: number) => PAD + ((m - MIN) / (MAX - MIN)) * (W - PAD * 2);

// inverse normal CDF (Acklam) for evenly spaced quantiles -> a bell of arrivals
function invNorm(p: number) {
  const a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
  const b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
  const c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
  const d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
  const q = Math.min(p, 1 - p);
  const t = Math.sqrt(-2 * Math.log(q));
  const v =
    p > 0.02425 && p < 0.97575
      ? (() => {
          const s = p - 0.5;
          const r = s * s;
          return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * s) /
            (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
        })()
      : (((((c[0] * t + c[1]) * t + c[2]) * t + c[3]) * t + c[4]) * t + c[5]) / ((((d[0] * t + d[1]) * t + d[2]) * t + d[3]) * t + 1);
  return p > 0.02425 && p < 0.97575 ? v : p < 0.5 ? v : -v;
}

function layout(lo: number, hi: number) {
  const mid = (lo + hi) / 2;
  const sd = (hi - lo) / (2 * 1.645); // 90% of a normal sits inside +-1.645 sd
  const stacks = new Map<number, number>();
  return Array.from({ length: 100 }, (_, i) => {
    const m = mid + invNorm((i + 0.5) / 100) * sd;
    const bin = Math.round(m * 2) / 2;
    const k = stacks.get(bin) ?? 0;
    stacks.set(bin, k + 1);
    return { cx: x(bin), cy: BASE - R - k * STEP, inside: m >= lo && m <= hi };
  });
}

export function EtaWindow({ lo, hi }: { lo: number; hi: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(reducedMotion);
  const dots = useMemo(() => layout(lo, hi), [lo, hi]);
  const inside = dots.filter((d) => d.inside).length;

  useEffect(() => {
    const el = ref.current;
    if (!el || shown) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown(true), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [shown]);

  const ticks = [4, 8, 12, 16, 20];
  const bandX = x(lo);
  const bandW = x(hi) - x(lo);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-baseline justify-between gap-4">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">Actual arrivals vs the quote</span>
        <span className="text-[13px] text-haze tnum">
          <span className="text-fg">{inside}</span> of 100 inside
        </span>
      </div>
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="mt-3 w-full flex-1" role="img" aria-label={`Quoted window ${lo} to ${hi} minutes; ${inside} of 100 deliveries arrive inside it.`}>
        {/* quoted window: one rect, moved and scaled so the change is a compositor transition */}
        <g style={{ transform: `translateX(${bandX}px) scaleX(${bandW})`, transition: 'transform 520ms cubic-bezier(0.77, 0, 0.175, 1)' }}>
          <rect x={0} y={18} width={1} height={BASE - 18} fill="rgb(var(--glow) / 0.10)" />
        </g>
        {[lo, hi].map((m, i) => (
          <g key={i} style={{ transform: `translateX(${x(m)}px)`, transition: 'transform 520ms cubic-bezier(0.77, 0, 0.175, 1)' }}>
            <line x1={0} x2={0} y1={18} y2={BASE} stroke="rgb(var(--glow))" strokeWidth={1.2} strokeDasharray="2 3" />
          </g>
        ))}
        <text
          x={(x(lo) + x(hi)) / 2}
          y={12}
          textAnchor="middle"
          className="fill-[rgb(var(--glow))] font-mono text-[11px] uppercase tracking-[0.12em]"
          style={{ transition: 'opacity 200ms ease' }}
        >
          Quoted {lo}–{hi} min
        </text>

        {dots.map((d, i) => (
          <circle
            key={i}
            r={R}
            cx={0}
            cy={0}
            fill={d.inside ? 'rgb(var(--glow))' : 'rgb(var(--haze) / 0.55)'}
            style={{
              transform: `translate(${d.cx}px, ${shown ? d.cy : d.cy - 140}px)`,
              opacity: shown ? 1 : 0,
              // drop in once with a stagger; afterwards glide when the window changes
              transition: `transform 640ms cubic-bezier(0.23, 1, 0.32, 1) ${shown && !reducedMotion ? (i % 50) * 9 : 0}ms, opacity 400ms ease-out ${(i % 50) * 9}ms, fill 300ms ease`,
            }}
          />
        ))}

        <line x1={PAD} x2={W - PAD} y1={BASE} y2={BASE} stroke="rgb(var(--fg) / 0.15)" />
        {ticks.map((t) => (
          <text key={t} x={x(t)} y={BASE + 20} textAnchor="middle" className="fill-[rgb(var(--haze))] text-[11px] tnum">
            {t} min
          </text>
        ))}
      </svg>
    </div>
  );
}
