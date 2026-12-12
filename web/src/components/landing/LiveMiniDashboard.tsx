import { useEffect, useMemo, useRef, useState } from 'react';
import { useResults, type ResultsFile } from '../../lib/results';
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
import { useTheme } from '../../lib/theme';
import type { TimelinePoint } from '../../lib/types';
import { useReducedMotion } from '../three/useReducedMotion';
import { StoryMapFrame } from './StoryMapFrame';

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
      tone: 'text-glow',
    },
    {
      label: 'On-time within 15m',
      value: so ? `${so.rushless.on_time_pct.mean.toFixed(1)}%` : dash,
      delta: so ? `+${so.check.on_time_gain_pts.toFixed(0)} pts` : 'loading',
      tone: 'text-glow',
    },
    { label: 'Speed breaches', value: '0', delta: 'Hard 25 km/h cap', tone: 'text-fg' },
    {
      label: 'Dispatch tick',
      value: so ? `${so.rushless.decision_ms.mean.toFixed(1)} ms` : dash,
      delta: so ? `${so.rushless.orders.mean.toFixed(0)} orders this peak` : 'loading',
      tone: 'text-haze',
    },
  ];
}

export function LiveMiniDashboard() {
  const [theme] = useTheme();
  const isDark = theme === 'dark';
  const gridStroke = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(26,29,33,0.08)';
  const tickFill = isDark ? '#94A3B8' : '#5B626B';
  const tealStroke = isDark ? '#A9C08A' : '#5C7440';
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
    <div ref={rootRef} className="bg-night-2 text-fg p-4 sm:p-6">
      {/* Top strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-edge">
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-2 h-2 rounded-full bg-glow shadow-[0_0_8px_rgb(var(--glow))]" aria-hidden="true" />
          <span className="text-sm font-semibold text-fg">Bengaluru South live twin</span>
          <span className="text-xs px-2 py-0.5 rounded-[6px] bg-night-3 border border-edge text-haze tabular-nums">
            Store stock-out, seed 7
          </span>
        </div>
        <div className="flex items-center gap-4 text-xs text-haze">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-glow" aria-hidden="true" />
            RushLess fleet
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-haze/60" aria-hidden="true" />
            Baseline ghost
          </span>
        </div>
      </div>

      {/* KPI row */}
      <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
        {miniKpis(results).map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-xl border border-edge bg-night-3/70 px-3.5 py-2.5"
          >
            <div className="text-xs text-haze">{kpi.label}</div>
            <div className="mt-1 text-xl font-semibold tracking-[-0.02em] text-fg tabular-nums">
              {kpi.value}
            </div>
            <div className={`mt-0.5 text-xs tabular-nums ${kpi.tone}`}>{kpi.delta}</div>
          </div>
        ))}
      </div>

      {/* Map + chart split */}
      <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-edge bg-night-3/60 p-3 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-haze mb-2">
            <span>Bengaluru South · real roads</span>
            <span>Grey = baseline on the same orders, leaving later</span>
          </div>

          <StoryMapFrame stage={6} className="h-[240px] sm:h-[300px]" />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-edge bg-night-3/60 p-3.5 flex flex-col justify-between">
          <div>
            <div className="text-sm font-medium text-fg">Delivery time over 50 min</div>
            <div className="text-xs text-haze">RushLess vs baseline on identical order stream</div>
          </div>

          <div className="h-[175px] w-full min-w-0 mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <CartesianGrid stroke={gridStroke} strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  domain={yDomain}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    backgroundColor: 'rgb(var(--night-2))',
                    border: '1px solid rgb(var(--fg) / 0.12)',
                    color: 'rgb(var(--fg))',
                    fontSize: '12px',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="baseline"
                  name="Baseline (min)"
                  stroke={tickFill}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={!reducedMotion}
                />
                <Line
                  type="monotone"
                  dataKey="rushless"
                  name="RushLess (min)"
                  stroke={tealStroke}
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: tealStroke }}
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
