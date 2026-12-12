import { useEffect, useMemo, useRef, useState } from 'react';
import { useResults, type ResultsFile } from '../../lib/results';
import { motion } from 'framer-motion';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../../lib/api';
import type { TimelinePoint } from '../../lib/types';
import { useReducedMotion } from '../three/useReducedMotion';

interface ChartRow {
  label: string;
  rushless: number;
  baseline: number;
}

const FALLBACK_CHART_DATA: ChartRow[] = [
  { label: '0m', rushless: 14.4, baseline: 24.8 },
  { label: '10m', rushless: 14.1, baseline: 26.5 },
  { label: '20m', rushless: 13.8, baseline: 28.4 },
  { label: '30m', rushless: 14.2, baseline: 29.2 },
  { label: '40m', rushless: 13.6, baseline: 27.8 },
  { label: '50m', rushless: 13.9, baseline: 26.5 },
];

const MAX_CHART_POINTS = 12;
const FETCH_TIMEOUT_MS = 4000;

function formatClockTime(minute: number): string {
  const totalMinutes = 17 * 60 + 30 + Math.round(minute);
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const mins = ((totalMinutes % 60) + 60) % 60;
  return `${hour12}:${String(mins).padStart(2, '0')}`;
}

function downsampleEvenly<T>(items: T[], maxPoints = MAX_CHART_POINTS): T[] {
  if (items.length <= maxPoints) return items;
  const result: T[] = [];
  const lastIdx = items.length - 1;
  for (let i = 0; i < maxPoints; i += 1) {
    const idx = Math.round((i * lastIdx) / (maxPoints - 1));
    result.push(items[idx]);
  }
  return result;
}

function buildChartRows(
  baseline: TimelinePoint[],
  rushless: TimelinePoint[],
): ChartRow[] {
  const baselineByMinute = new Map<number, TimelinePoint>();
  for (const pt of baseline) {
    if (Number.isFinite(pt.minute) && Number.isFinite(pt.avg_min)) {
      baselineByMinute.set(pt.minute, pt);
    }
  }

  const zipped: Array<{ minute: number; row: ChartRow }> = [];
  for (const pt of rushless) {
    if (!Number.isFinite(pt.minute) || !Number.isFinite(pt.avg_min)) continue;
    const basePt = baselineByMinute.get(pt.minute);
    if (!basePt) continue;
    zipped.push({
      minute: pt.minute,
      row: {
        label: formatClockTime(pt.minute),
        rushless: pt.avg_min,
        baseline: basePt.avg_min,
      },
    });
  }

  zipped.sort((a, b) => a.minute - b.minute);
  return downsampleEvenly(zipped.map((item) => item.row));
}

function computeYDomain(rows: ChartRow[]): [number, number] {
  if (rows.length === 0) return [10, 32];
  let minVal = Infinity;
  let maxVal = -Infinity;
  for (const row of rows) {
    if (row.rushless < minVal) minVal = row.rushless;
    if (row.baseline < minVal) minVal = row.baseline;
    if (row.rushless > maxVal) maxVal = row.rushless;
    if (row.baseline > maxVal) maxVal = row.baseline;
  }
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return [10, 32];
  }
  return [Math.max(0, Math.floor(minVal - 2)), Math.ceil(maxVal + 2)];
}

function miniKpis(res: ResultsFile | null) {
  const so = res?.scenarios?.stockout_store2;
  const dash = '\u2014';
  return [
    {
      label: 'Avg delivery',
      value: so ? `${so.rushless.avg_min.mean.toFixed(1)} min` : dash,
      delta: so ? `${(-so.check.faster_pct).toFixed(0)}% vs baseline` : 'loading',
      tone: 'text-teal',
    },
    {
      label: 'On-time within 15m',
      value: so ? `${so.rushless.on_time_pct.mean.toFixed(1)}%` : dash,
      delta: so ? `+${so.check.on_time_gain_pts.toFixed(0)} pts` : 'loading',
      tone: 'text-teal',
    },
    { label: 'Speed breaches', value: '0', delta: 'Hard 25 km/h cap', tone: 'text-ink' },
    {
      label: 'Dispatch tick',
      value: so ? `${so.rushless.decision_ms.mean.toFixed(1)} ms` : dash,
      delta: so ? `${so.rushless.orders.mean.toFixed(0)} orders this peak` : 'loading',
      tone: 'text-ink',
    },
  ];
}

const TEAL_PATHS = [
  {
    d: 'M 72 92 L 136 92 L 154 58 L 210 58',
    cx: [72, 136, 154, 210, 154, 72],
    cy: [92, 92, 58, 58, 58, 92],
    duration: 7.5,
  },
  {
    d: 'M 218 164 L 218 118 L 274 118 L 296 86',
    cx: [218, 218, 274, 296, 218],
    cy: [164, 118, 118, 86, 164],
    duration: 6.4,
  },
  {
    d: 'M 332 94 L 388 94 L 388 148 L 328 148',
    cx: [332, 388, 388, 328, 332],
    cy: [94, 94, 148, 148, 94],
    duration: 8.2,
  },
];

const GHOST_PATHS = [
  {
    cx: [72, 175, 292, 175, 72],
    cy: [92, 146, 146, 146, 92],
    duration: 11.5,
  },
  {
    cx: [218, 132, 92, 218],
    cy: [164, 186, 118, 164],
    duration: 12.2,
  },
];

export function LiveMiniDashboard() {
  const results = useResults();
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const [chartData, setChartData] = useState<ChartRow[]>(FALLBACK_CHART_DATA);

  useEffect(() => {
    let active = true;
    let timeoutId: number | undefined;
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }

    let started = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries.some((entry) => entry.isIntersecting)) {
          return;
        }
        started = true;
        observer.disconnect();

        let timedOut = false;
        timeoutId = window.setTimeout(() => {
          timedOut = true;
        }, FETCH_TIMEOUT_MS);

        api
          .simCompare({ scenario: 'stockout_store2', seed: 7 })
          .then((res) => {
            if (!active || timedOut) return;
            window.clearTimeout(timeoutId);
            const rows = buildChartRows(res.baseline.timeline, res.rushless.timeline);
            if (rows.length > 0) {
              setChartData(rows);
            }
          })
          .catch(() => {
            if (!active || timedOut) return;
            window.clearTimeout(timeoutId);
          });
      },
      { threshold: 0.1 },
    );

    observer.observe(el);

    return () => {
      active = false;
      observer.disconnect();
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    };
  }, []);

  const yDomain = useMemo(() => computeYDomain(chartData), [chartData]);

  return (
    <div ref={rootRef} className="bg-paper text-ink p-4 sm:p-6">
      {/* Top strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-line">
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-2 h-2 rounded-full bg-teal" aria-hidden="true" />
          <span className="text-sm font-semibold text-ink">Bengaluru South live twin</span>
          <span className="text-xs px-2 py-0.5 rounded-[6px] bg-mist border border-line text-slate tabular-nums">
            Store stock-out, seed 7
          </span>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-teal" aria-hidden="true" />
            RushLess fleet
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-ghost opacity-70" aria-hidden="true" />
            Baseline ghost
          </span>
        </div>
      </div>

      {/* KPI row */}
      <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {miniKpis(results).map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-[10px] border border-line bg-mist/40 px-3.5 py-2.5"
          >
            <div className="text-xs text-slate">{kpi.label}</div>
            <div className="mt-1 text-xl font-semibold tracking-[-0.02em] text-ink tabular-nums">
              {kpi.value}
            </div>
            <div className={`mt-0.5 text-xs tabular-nums ${kpi.tone}`}>{kpi.delta}</div>
          </div>
        ))}
      </div>

      {/* Map + chart split */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-[12px] border border-line bg-mist/60 p-3 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate mb-2">
            <span>HSR Layout, Koramangala, BTM corridors</span>
            <span className="text-amber">3 flood edges avoided</span>
          </div>

          <svg
            viewBox="0 0 460 220"
            className="w-full h-[200px] sm:h-[220px] rounded-[8px] bg-paper border border-line"
            role="img"
            aria-label="Stylised street map showing RushLess teal riders and baseline grey ghost riders"
          >
            {/* Subtle street grid */}
            <g stroke="#E3E5E1" strokeWidth="1">
              <line x1="40" y1="36" x2="430" y2="36" />
              <line x1="30" y1="92" x2="440" y2="92" />
              <line x1="30" y1="148" x2="430" y2="148" />
              <line x1="50" y1="192" x2="410" y2="192" />
              <line x1="72" y1="18" x2="72" y2="205" />
              <line x1="154" y1="18" x2="154" y2="205" />
              <line x1="218" y1="18" x2="218" y2="205" />
              <line x1="332" y1="18" x2="332" y2="205" />
              <line x1="388" y1="18" x2="388" y2="205" />
            </g>

            {/* Agara-like lake */}
            <path
              d="M 304 166 Q 345 154 374 172 Q 380 198 340 202 Q 302 198 304 166 Z"
              fill="#DCE7ED"
            />

            {/* Flood zone indicator */}
            <circle cx="272" cy="148" r="14" fill="#B7791F" fillOpacity="0.18" stroke="#B7791F" strokeDasharray="3 2" strokeWidth="1.2" />

            {/* Ghost baseline paths */}
            <path
              d="M 72 92 L 175 146 L 292 146"
              fill="none"
              stroke="#A7ADB3"
              strokeWidth="1.75"
              strokeDasharray="4 4"
              opacity="0.7"
            />
            <path
              d="M 218 164 L 132 186 L 92 118"
              fill="none"
              stroke="#A7ADB3"
              strokeWidth="1.75"
              strokeDasharray="4 4"
              opacity="0.7"
            />

            {/* RushLess teal paths */}
            {TEAL_PATHS.map((p, idx) => (
              <path
                key={idx}
                d={p.d}
                fill="none"
                stroke="#0F6E68"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}

            {/* 3 Dark stores */}
            <rect x="65" y="85" width="14" height="14" rx="3" fill="#1A1D21" />
            <rect x="211" y="157" width="14" height="14" rx="3" fill="#1A1D21" />
            <rect x="325" y="87" width="14" height="14" rx="3" fill="#1A1D21" />

            {/* Ghost riders */}
            {GHOST_PATHS.map((gp, i) => (
              <motion.circle
                key={`ghost-${i}`}
                r="5.5"
                fill="#A7ADB3"
                fillOpacity="0.65"
                cx={gp.cx[0]}
                cy={gp.cy[0]}
                animate={reducedMotion ? undefined : { cx: gp.cx, cy: gp.cy }}
                transition={
                  reducedMotion
                    ? undefined
                    : { duration: gp.duration, repeat: Infinity, ease: 'linear' }
                }
              />
            ))}

            {/* RushLess teal riders */}
            {TEAL_PATHS.map((tp, i) => (
              <motion.circle
                key={`teal-${i}`}
                r="6"
                fill="#0F6E68"
                stroke="#FFFFFF"
                strokeWidth="1.5"
                cx={tp.cx[1]}
                cy={tp.cy[1]}
                animate={reducedMotion ? undefined : { cx: tp.cx, cy: tp.cy }}
                transition={
                  reducedMotion
                    ? undefined
                    : { duration: tp.duration, repeat: Infinity, ease: 'linear' }
                }
              />
            ))}
          </svg>
        </div>

        <div className="lg:col-span-5 rounded-[12px] border border-line bg-paper p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-sm font-medium text-ink">Delivery time over 50 min</div>
            <div className="text-xs text-slate">RushLess vs baseline on identical order stream</div>
          </div>

          <div className="h-[175px] w-full min-w-0 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid stroke="#E3E5E1" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#8D939A' }}
                  axisLine={{ stroke: '#E3E5E1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={yDomain}
                  tick={{ fontSize: 11, fill: '#8D939A' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E3E5E1',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  name="Baseline (min)"
                  stroke="#A7ADB3"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={!reducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey="rushless"
                  name="RushLess (min)"
                  stroke="#0F6E68"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: '#0F6E68' }}
                  isAnimationActive={!reducedMotion}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
