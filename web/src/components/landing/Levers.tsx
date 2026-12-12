import type { ReactNode } from 'react';
import { StoryMapFrame } from './StoryMapFrame';
import { Reveal, SectionEyebrow, SpotlightCard } from './SpotlightCard';
import { leverSaving, useResults, type ResultsFile } from '../../lib/results';

type Stat = { value: string; label: string; accent: boolean };

function featuredStats(res: ResultsFile | null): Stat[] {
  const so = res?.scenarios?.stockout_store2;
  const save = leverSaving(res, 'stockout_store2', 'smart_store');
  return [
    { value: save == null ? '—' : `-${save.toFixed(1)} min`, label: 'from smart store choice alone, stock-out evening', accent: true },
    {
      value: so ? `${so.baseline.avg_min.mean.toFixed(1)} → ${so.rushless.avg_min.mean.toFixed(1)} min` : '—',
      label: 'stock-out average, baseline vs full RushLess',
      accent: false,
    },
    {
      value: so ? `${so.baseline.on_time_pct.mean.toFixed(0)}% → ${so.rushless.on_time_pct.mean.toFixed(0)}%` : '—',
      label: 'orders within 15 min, same evening',
      accent: true,
    },
  ];
}


interface MiniPanelRow {
  label: string;
  value: string;
  highlight?: boolean;
}

function MiniPanel({
  header,
  rows,
  barWidth,
}: {
  header: string;
  rows: MiniPanelRow[];
  barWidth?: string;
}) {
  return (
    <div className="mt-1 rounded-xl border border-edge bg-night p-3 text-[12px]">
      <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-haze">
        {header}
      </div>
      {rows.map((row, idx) => (
        <div
          key={row.label}
          className={`flex items-center justify-between gap-3 py-1.5${idx > 0 ? ' border-t border-edge' : ''}`}
        >
          <span className="text-haze">{row.label}</span>
          <span className={`${row.highlight ? 'text-glow' : 'text-fg'} tabular-nums text-right`}>
            {row.value}
          </span>
        </div>
      ))}
      {barWidth && (
        <div className="mt-1.5 h-1 rounded-full bg-fg/10">
          <div className="h-full rounded-full bg-glow" style={{ width: barWidth }} />
        </div>
      )}
    </div>
  );
}

function DiagramHandoff() {
  return (
    <MiniPanel
      header="Just-in-time handoff"
      rows={[
        { label: 'Picker priority', value: 'Closest rider first' },
        { label: 'Rider arrival', value: 'As bag is packed' },
        { label: 'Shelf & bay idle', value: 'Zero-wait', highlight: true },
      ]}
      barWidth="92%"
    />
  );
}

function DiagramBatching() {
  return (
    <MiniPanel
      header="PyVRP batch solver"
      rows={[
        { label: 'Solver tick', value: '15 s' },
        { label: 'Drops per batch', value: '2 to 4', highlight: true },
        { label: 'Rider matching', value: 'Hungarian' },
      ]}
      barWidth="76%"
    />
  );
}

function DiagramReposition() {
  return (
    <MiniPanel
      header="LightGBM demand forecast"
      rows={[
        { label: 'Zone forecast', value: '20 min ahead', highlight: true },
        { label: 'Idle riders wait at', value: 'Store or e-cart' },
        { label: 'Staging rule', value: 'Most orders / free rider' },
      ]}
      barWidth="84%"
    />
  );
}

function DiagramMicroDepot() {
  return (
    <MiniPanel
      header="Mobile e-cart depots"
      rows={[
        { label: 'Preloaded stock', value: '2 e-carts · top-20 SKUs' },
        { label: 'Service radius', value: 'Within 1.8 km' },
        { label: 'Fully covered basket', value: 'Skips picking', highlight: true },
      ]}
      barWidth="70%"
    />
  );
}

function DiagramSocietyGate() {
  return (
    <MiniPanel
      header="Society gate batching"
      rows={[
        { label: 'Gate and lift dwell', value: '3 to 5 min' },
        { label: 'Same-society drops', value: 'One gate entry' },
        { label: 'Gate-Meet checkout', value: 'Rs 10 off', highlight: true },
      ]}
      barWidth="65%"
    />
  );
}

interface LeverCardProps {
  number: string;
  title: string;
  description: string;
  metric: string;
  diagram: ReactNode;
  statLine?: string;
  className?: string;
  featured?: boolean;
}

function LeverTile({
  number,
  title,
  description,
  metric,
  diagram,
  statLine,
  className = '',
  featured = false,
}: LeverCardProps) {
  const results = useResults();
  return (
    <SpotlightCard
      as="article"
      className={`p-5 sm:p-7 ${featured ? 'bg-night-2' : ''} ${className}`}
    >
      <div className="flex h-full flex-col justify-between gap-5">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">{number}</span>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">{metric}</span>
          </div>
          <h3
            className={`mt-3 font-semibold tracking-[-0.02em] text-gradient ${
              featured ? 'text-2xl sm:text-[28px] leading-[1.2]' : 'text-xl leading-[1.25]'
            }`}
          >
            {title}
          </h3>
          <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.6] text-haze">{description}</p>
        </div>

        {featured ? (
          <div className="flex flex-col gap-5">
            {diagram}

            <div className="pt-4 border-t border-edge space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {featuredStats(results).map((stat, idx) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-edge bg-night-2 px-3.5 py-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)]"
                  >
                    <div
                      className={`text-lg sm:text-[20px] font-normal tracking-[-0.03em] leading-[1.2] tabular-nums ${
                        idx === 0 && stat.accent ? 'text-glow' : 'text-fg'
                      }`}
                    >
                      {stat.value}
                    </div>
                    <div className="mt-1 text-xs leading-[1.45] text-haze">{stat.label}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs leading-[1.5]">
                <span className="text-haze">
                  The nearest store was out of stock; RushLess rerouted to the store that could deliver soonest.
                </span>
                <span className="text-haze/75 tabular-nums shrink-0">
                  Mean of seeds 1-5, levers added one at a time.
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-2 space-y-3">
            {diagram}
            {statLine && (
              <p className="pt-2.5 border-t border-edge text-xs sm:text-[13px] font-medium leading-[1.45] text-glow tabular-nums">
                {statLine}
              </p>
            )}
          </div>
        )}
      </div>
    </SpotlightCard>
  );
}

function saved(res: ResultsFile | null, scenario: string, lever: string, label: string) {
  const v = leverSaving(res, scenario, lever);
  return v == null ? null : `${v >= 0 ? '-' : '+'}${Math.abs(v).toFixed(1)} min ${label}`;
}

export function Levers() {
  const res = useResults();
  const batching = [saved(res, 'match_night', 'batching', 'on match night'), saved(res, 'rider_shortage', 'batching', 'in a rider shortage')]
    .filter(Boolean)
    .join(', ');
  return (
    <section id="product" className="bg-night">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 md:py-32">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <SectionEyebrow>Six operational levers</SectionEyebrow>
          <h2 className="mt-3 text-[32px] sm:text-[36px] lg:text-[48px] font-normal tracking-[-0.035em] leading-[1.08] text-gradient">
            Six operational levers,
            <br className="hidden sm:block" />{' '}
            <span className="text-gradient-glow">one dispatch brain</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.65] text-haze">
            RushLess removes idle wait at stores, shelves, and apartment gates so riders deliver faster without riding faster.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <LeverTile
            number="01"
            title="Smart store choice and stock-out recovery"
            description="Each basket goes to the store that can deliver it soonest, counting picker queue, pack time, rider approach and the road leg. A store that is out of an item is skipped, or the customer is offered a substitute, so one stock-out never stalls the order."
            metric="Total-time argmin"
            diagram={<StoryMapFrame stage={5} className="h-[300px] sm:h-[360px]" />}
            featured
            className="lg:col-span-7 lg:row-span-2"
          />

          <LeverTile
            number="02"
            title="Just-in-time pick handoff"
            description="Riders are dispatched to arrive as the bag is packed, and pickers serve the orders whose rider is closest first. Orders do not cool on shelves and riders do not idle in store bays."
            metric="Zero-wait handoff"
            diagram={<DiagramHandoff />}
            className="lg:col-span-5"
          />

          <LeverTile
            number="03"
            title="Rolling-horizon batching and routing"
            description="Every 15 seconds, a time-budgeted solver solves a PyVRP batch per store (2 to 4 drops, soft SLA deadlines, release at pack time) and assigns riders with Hungarian matching, under hard detour, break and speed limits."
            metric="15 s tick solver"
            diagram={<DiagramBatching />}
            statLine={batching || undefined}
            className="lg:col-span-5"
          />

          <LeverTile
            number="04"
            title="Predictive rider repositioning"
            description="A LightGBM demand forecast (benchmarked against Chronos-2 and won) predicts each zone 20 minutes ahead; idle riders wait at the dark store or e-cart with the most orders per free rider."
            metric="20 min forecast"
            diagram={<DiagramReposition />}
            statLine={saved(res, 'monsoon_evening', 'reposition', 'in the monsoon evening') ?? undefined}
            className="lg:col-span-4"
          />

          <LeverTile
            number="05"
            title="Mobile Zipf micro-depots"
            description="Two e-carts preloaded with the top-20 Zipf SKUs park at forecast hotspots; a basket fully covered by the cart skips picking. Carts are staffed only when the forecast says they pay for themselves."
            metric="0 min pick time"
            diagram={<DiagramMicroDepot />}
            statLine="Serves customers within 1.8 km; cart hours are in cost per order"
            className="lg:col-span-4"
          />

          <LeverTile
            number="06"
            title="Last-100m gate and society batching"
            description="Models apartment gate and lift dwell (3 to 5 min), lets same-society drops share one gate entry, and offers Gate-Meet (Rs 10 off) at checkout when it is busy or raining."
            metric="Shared gate dwell"
            diagram={<DiagramSocietyGate />}
            statLine={saved(res, 'monsoon_evening', 'society', 'in the monsoon evening') ?? undefined}
            className="lg:col-span-4"
          />
        </Reveal>
      </div>
    </section>
  );
}
