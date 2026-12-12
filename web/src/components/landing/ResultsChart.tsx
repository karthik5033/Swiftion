import clsx from 'clsx';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTheme } from '../../lib/theme';
import { SpotlightCard } from './SpotlightCard';

export interface ResultsChartProps {
  baselineAvg: number;
  rushlessAvg: number;
  baselineP90: number;
  rushlessP90: number;
  reducedMotion?: boolean;
  className?: string;
}

interface ChartRow {
  metric: string;
  baseline: number;
  rushless: number;
}

interface TooltipPayloadItem {
  dataKey?: string | number;
  name?: string | number;
  value?: string | number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: readonly TooltipPayloadItem[];
  label?: string | number;
}

function ChartTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-edge bg-night-3 px-3 py-2 text-xs shadow-lg">
      <p className="mb-1.5 font-medium text-fg">{label} delivery time</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const isRushLess = entry.dataKey === 'rushless';
          const numVal = typeof entry.value === 'number' ? entry.value.toFixed(1) : entry.value;
          return (
            <div
              key={String(entry.dataKey)}
              className="flex items-center justify-between gap-4"
            >
              <span className="inline-flex items-center gap-1.5 text-haze">
                <span
                  className={clsx(
                    'inline-block h-2 w-2 rounded-sm',
                    isRushLess ? 'bg-glow' : 'bg-haze/70',
                  )}
                  aria-hidden="true"
                />
                {entry.name}
              </span>
              <span className="tnum font-medium text-fg">{numVal} min</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ResultsChart({
  baselineAvg,
  rushlessAvg,
  baselineP90,
  rushlessP90,
  reducedMotion = false,
  className,
}: ResultsChartProps) {
  const [theme] = useTheme();
  const isDark = theme === 'dark';
  const gridStroke = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(26,29,33,0.08)';
  const tickFill = isDark ? '#94A3B8' : '#5B626B';
  const tealFill = isDark ? '#A9C08A' : '#5C7440';
  const cursorFill = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(26,29,33,0.04)';

  const data: ChartRow[] = [
    {
      metric: 'Average',
      baseline: Number(baselineAvg.toFixed(1)),
      rushless: Number(rushlessAvg.toFixed(1)),
    },
    {
      metric: 'P90',
      baseline: Number(baselineP90.toFixed(1)),
      rushless: Number(rushlessP90.toFixed(1)),
    },
  ];

  return (
    <SpotlightCard className={clsx('tnum p-5 sm:p-6 font-sans', className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-medium text-fg">
            Delivery time comparison (min)
          </h3>
          <p className="mt-0.5 text-xs text-haze">
            P90 tail latency: {baselineP90.toFixed(1)} → {rushlessP90.toFixed(1)} min
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-haze">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-haze/70" aria-hidden="true" />
            <span>Baseline</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-glow" aria-hidden="true" />
            <span className="font-medium text-fg">RushLess</span>
          </span>
        </div>
      </div>

      <div className="h-[168px] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            layout="vertical"
            barGap={6}
            barCategoryGap="24%"
            margin={{ top: 4, right: 16, left: 0, bottom: 2 }}
          >
            <CartesianGrid stroke={gridStroke} horizontal={false} />
            <XAxis
              type="number"
              tick={{ fill: tickFill, fontSize: 12 }}
              axisLine={{ stroke: gridStroke }}
              tickLine={false}
              tickFormatter={(value: number | string) => `${value}m`}
            />
            <YAxis
              type="category"
              dataKey="metric"
              tick={{ fill: tickFill, fontSize: 12 }}
              axisLine={{ stroke: gridStroke }}
              tickLine={false}
              width={64}
            />
            <Tooltip
              content={<ChartTooltip />}
              cursor={{ fill: cursorFill }}
            />
            <Bar
              dataKey="baseline"
              name="Baseline"
              fill="#64748B"
              radius={[0, 4, 4, 0]}
              maxBarSize={18}
              isAnimationActive={!reducedMotion}
              animationDuration={400}
            />
            <Bar
              dataKey="rushless"
              name="RushLess"
              fill={tealFill}
              radius={[0, 4, 4, 0]}
              maxBarSize={18}
              isAnimationActive={!reducedMotion}
              animationDuration={400}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </SpotlightCard>
  );
}
