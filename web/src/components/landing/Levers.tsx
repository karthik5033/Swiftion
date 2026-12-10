import type { ReactNode } from 'react';
import { LeverStoreAnimation } from './LeverStoreAnimation';

const FEATURED_STATS = [
  {
    value: '-8.0 min',
    label: 'average delivery, store stock-out scenario',
    accent: true,
  },
  {
    value: '27.2 → 13.2 min',
    label: 'stock-out average after batching is added',
    accent: false,
  },
  {
    value: '0 min',
    label: 'rider wait at the bag when the handoff is timed',
    accent: true,
  },
] as const;

function DiagramStoreChoice() {
  return (
    <svg viewBox="0 0 180 56" className="w-full max-w-[180px] h-[56px]" fill="none" aria-hidden="true">
      <rect x="8" y="10" width="22" height="22" rx="4" stroke="#1A1D21" strokeWidth="1.5" />
      <rect x="8" y="38" width="22" height="12" rx="3" stroke="#8D939A" strokeWidth="1.25" />
      <path d="M30 21C68 21 96 28 148 28" stroke="#0F6E68" strokeWidth="1.75" />
      <path d="M30 44C72 44 102 32 148 28" stroke="#A7ADB3" strokeWidth="1.35" strokeDasharray="3 3" />
      <circle cx="154" cy="28" r="6" fill="#E3F1EF" stroke="#0F6E68" strokeWidth="1.5" />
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
              {FEATURED_STATS.map((stat) => (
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
                Picker priority follows incoming rider arrival time instead of raw checkout timestamp.
              </span>
              <span className="text-faint tabular-nums shrink-0">
                Seed-7 simulator runs, levers added one at a time.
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

export function Levers() {
  return (
    <section id="product" className="border-b border-line bg-paper">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] md:py-[128px]">
        <div className="max-w-[640px]">
          <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
            Six operational levers, one dispatch brain
          </h2>
          <p className="mt-4 text-base leading-[1.6] text-slate">
            Swiftion removes idle wait at stores, shelves, and apartment gates so riders deliver faster without riding faster.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <LeverTile
            number="01"
            title="Just-in-time pick handoff"
            description="Swiftion schedules rider arrival to match predicted pack-complete time and sequences picker queues by incoming rider ETA. Orders do not cool on shelves and riders do not idle in store bays."
            metric="Zero-wait handoff"
            diagram={<LeverStoreAnimation />}
            featured
            className="lg:col-span-7 lg:row-span-2"
          />

          <LeverTile
            number="02"
            title="Smart store choice and stock-out recovery"
            description="Assigns each basket to the store with the lowest total delivered time across picker queue, rider approach, and road leg, splitting or substituting missing items without breaking SLA."
            metric="Total-time argmin"
            diagram={<DiagramStoreChoice />}
            className="lg:col-span-5"
          />

          <LeverTile
            number="03"
            title="Rolling-horizon batching and routing"
            description="Every 15 seconds, a time-budgeted solver groups nearby orders into 2–3 drop loops with hard detour, break, and urban speed constraints."
            metric="15 s tick solver"
            diagram={<DiagramBatching />}
            statLine="-3.7 min in monsoon, -6.8 min in stock-out"
            className="lg:col-span-5"
          />

          <LeverTile
            number="04"
            title="Predictive rider repositioning"
            description="Forecasts store demand 30–60 minutes ahead and nudges idle riders only to dark stores with rest areas before queues build."
            metric="30–60 min horizon"
            diagram={<DiagramReposition />}
            statLine="Held back when most of the fleet is idle"
            className="lg:col-span-4"
          />

          <LeverTile
            number="05"
            title="Mobile Zipf micro-depots"
            description="Pre-loaded e-carts carrying the top 15–20 high-velocity SKUs stage near predicted hex peaks so picking time drops to zero."
            metric="0 min pick time"
            diagram={<DiagramMicroDepot />}
            statLine="Serves orders within 1.5 km from top-20 SKUs"
            className="lg:col-span-4"
          />

          <LeverTile
            number="06"
            title="Last-100m gate and society batching"
            description="Models apartment gate check-in and lift dwell, awards a batching bonus for same-society orders, and supports Gate-Meet checkout."
            metric="Shared gate dwell"
            diagram={<DiagramSocietyGate />}
            statLine="-5.4 min in monsoon (33.6 → 28.2)"
            className="lg:col-span-4"
          />
        </div>
      </div>
    </section>
  );
}
