import type { ReactNode } from 'react';
import { LeverStoreAnimation } from './LeverStoreAnimation';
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


function DiagramHandoff() {
  return (
    <svg viewBox="0 0 180 56" className="w-full max-w-[180px] h-[56px]" fill="none" aria-hidden="true">
      <path d="M10 18H150" stroke="#E3E5E1" strokeWidth="6" strokeLinecap="round" />
      <path d="M10 18H118" stroke="#A7ADB3" strokeWidth="6" strokeLinecap="round" />
      <path d="M10 40H150" stroke="#E3E5E1" strokeWidth="6" strokeLinecap="round" />
      <path d="M58 40H118" stroke="#0F6E68" strokeWidth="6" strokeLinecap="round" />
      <path d="M118 8V50" stroke="#1A1D21" strokeWidth="1.25" strokeDasharray="3 3" />
      <circle cx="118" cy="40" r="5" fill="#E3F1EF" stroke="#0F6E68" strokeWidth="1.5" />
      <text x="156" y="21" fontSize="8" fill="#5B626B">pack</text>
      <text x="156" y="43" fontSize="8" fill="#5B626B">rider</text>
    </svg>
  );
}

function DiagramBatching() {
  return (
    <svg viewBox="0 0 180 56" className="w-full max-w-[180px] h-[56px]" fill="none" aria-hidden="true">
      <circle cx="22" cy="28" r="5" fill="#0F6E68" />
      <path
        d="M27 28C55 8 92 8 118 18C144 28 144 46 112 48C82 50 56 42 27 28Z"
        stroke="#0F6E68"
        strokeWidth="1.6"
      />
      <circle cx="88" cy="12" r="4" fill="#FFFFFF" stroke="#1A1D21" strokeWidth="1.5" />
      <circle cx="132" cy="34" r="4" fill="#FFFFFF" stroke="#1A1D21" strokeWidth="1.5" />
      <circle cx="78" cy="44" r="4" fill="#FFFFFF" stroke="#1A1D21" strokeWidth="1.5" />
    </svg>
  );
}

function DiagramReposition() {
  return (
    <svg viewBox="0 0 180 56" className="w-full max-w-[180px] h-[56px]" fill="none" aria-hidden="true">
      <rect x="12" y="34" width="16" height="14" rx="2" stroke="#1A1D21" strokeWidth="1.4" />
      <rect x="34" y="24" width="16" height="24" rx="2" stroke="#1A1D21" strokeWidth="1.4" />
      <rect x="56" y="10" width="16" height="38" rx="2" fill="#E3F1EF" stroke="#0F6E68" strokeWidth="1.6" />
      <path d="M138 38C118 38 106 24 82 24" stroke="#0F6E68" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M88 19L80 24L88 29" stroke="#0F6E68" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="144" cy="38" r="5" fill="#0F6E68" />
    </svg>
  );
}

function DiagramMicroDepot() {
  return (
    <svg viewBox="0 0 180 56" className="w-full max-w-[180px] h-[56px]" fill="none" aria-hidden="true">
      <polygon points="34,10 52,20 52,38 34,48 16,38 16,20" stroke="#1A1D21" strokeWidth="1.4" />
      <rect x="26" y="23" width="16" height="12" rx="2" fill="#E3F1EF" stroke="#0F6E68" strokeWidth="1.5" />
      <path d="M56 29H122" stroke="#0F6E68" strokeWidth="1.6" strokeDasharray="3 3" />
      <circle cx="134" cy="21" r="4.5" stroke="#1A1D21" strokeWidth="1.5" />
      <circle cx="148" cy="35" r="4.5" stroke="#1A1D21" strokeWidth="1.5" />
    </svg>
  );
}

function DiagramSocietyGate() {
  return (
    <svg viewBox="0 0 180 56" className="w-full max-w-[180px] h-[56px]" fill="none" aria-hidden="true">
      <rect x="96" y="10" width="42" height="38" rx="4" stroke="#1A1D21" strokeWidth="1.5" />
      <line x1="108" y1="20" x2="114" y2="20" stroke="#1A1D21" strokeWidth="1.4" />
      <line x1="122" y1="20" x2="128" y2="20" stroke="#1A1D21" strokeWidth="1.4" />
      <line x1="108" y1="30" x2="114" y2="30" stroke="#1A1D21" strokeWidth="1.4" />
      <line x1="122" y1="30" x2="128" y2="30" stroke="#1A1D21" strokeWidth="1.4" />
      <path d="M16 38H88" stroke="#0F6E68" strokeWidth="1.75" />
      <circle cx="88" cy="38" r="5" fill="#E3F1EF" stroke="#0F6E68" strokeWidth="1.6" />
    </svg>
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
    <article
      className={`rounded-[12px] border border-line p-5 sm:p-7 flex flex-col justify-between gap-5 ${
        featured ? 'bg-mist' : 'bg-paper'
      } ${className}`}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-teal tabular-nums">{number}</span>
          <span className="text-xs text-faint tabular-nums">{metric}</span>
        </div>
        <h3
          className={`mt-3 font-semibold tracking-[-0.02em] text-ink ${
            featured ? 'text-2xl sm:text-[28px] leading-[1.2]' : 'text-xl leading-[1.25]'
          }`}
        >
          {title}
        </h3>
        <p className="mt-2.5 text-sm sm:text-[15px] leading-[1.6] text-slate">{description}</p>
      </div>

      {featured ? (
        <div className="flex flex-col gap-5">
          {diagram}

          <div className="pt-4 border-t border-line/80 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {featuredStats(results).map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-[8px] border border-line bg-paper px-3.5 py-3"
                >
                  <div
                    className={`text-lg sm:text-[20px] font-semibold tracking-[-0.02em] leading-[1.2] tabular-nums ${
                      stat.accent ? 'text-teal' : 'text-ink'
                    }`}
                  >
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs leading-[1.45] text-slate">{stat.label}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs leading-[1.5]">
              <span className="text-slate">
                The nearest store was out of stock; RushLess rerouted to the store that could deliver soonest.
              </span>
              <span className="text-faint tabular-nums shrink-0">
                Mean of seeds 1-5, levers added one at a time.
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="pt-2 space-y-3">
          {diagram}
          {statLine && (
            <p className="pt-2.5 border-t border-line/80 text-xs sm:text-[13px] font-medium leading-[1.45] text-teal tabular-nums">
              {statLine}
            </p>
          )}
        </div>
      )}
    </article>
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
    <section id="product" className="border-b border-line bg-paper">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] md:py-[128px]">
        <div className="max-w-[640px]">
          <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
            Six operational levers, one dispatch brain
          </h2>
          <p className="mt-4 text-base leading-[1.6] text-slate">
            RushLess removes idle wait at stores, shelves, and apartment gates so riders deliver faster without riding faster.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <LeverTile
            number="01"
            title="Smart store choice and stock-out recovery"
            description="Each basket goes to the store that can deliver it soonest, counting picker queue, pack time, rider approach and the road leg. A store that is out of an item is skipped, or the customer is offered a substitute, so one stock-out never stalls the order."
            metric="Total-time argmin"
            diagram={<LeverStoreAnimation />}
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
        </div>
      </div>
    </section>
  );
}
