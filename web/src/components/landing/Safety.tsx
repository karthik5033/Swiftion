import { ShieldCheck, Info } from 'lucide-react';
import { Reveal, SectionEyebrow, SpotlightCard } from './SpotlightCard';

const SAFETY_POINTS = [
  'A hard 25 km/h cap applies to both fleets; in rain the road speed drops 15% and flood spots are routed around, never sped through.',
  'A mandatory 10-minute break after every 2 hours of riding cannot be overridden by surge queues.',
  'Repositioned riders wait at dark stores or a staffed e-cart, not on the roadside.',
  'Rider matching adds a fatigue penalty, so riders who have worked less this shift get the next order.',
] as const;

const ORDER_REASONS = [
  'Sent to HSR Sector 2: nearest store with every item and a short queue.',
  'You arrive at HSR Sector 2 0.9 min before the bag is ready, so nobody waits at the counter.',
  'You were chosen partly because you have worked less this shift than the other free riders.',
  'Promised 7-9 min at checkout; delivered in 7.9 min.',
] as const;

export function Safety() {
  return (
    <section id="safety" className="bg-night">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 md:py-32">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <SectionEyebrow>Rider safety</SectionEyebrow>
          <h2 className="mt-3 text-[32px] sm:text-[36px] lg:text-[48px] font-normal tracking-[-0.035em] leading-[1.08] text-gradient">
            Safety caps built into the solver,
            <br className="hidden sm:block" />{' '}
            <span className="text-gradient-glow">not a policy slide</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.65] text-haze">
            Speed is never an optimisation variable. Every dispatch decision respects shift limits and logs a plain-language reason in the spirit of the Karnataka Gig Workers Act, 2025.
          </p>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <Reveal className="lg:col-span-6">
            <ul className="space-y-4">
              {SAFETY_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-3 text-sm sm:text-[15px] leading-[1.6] text-fg/90">
                  <ShieldCheck className="w-5 h-5 text-glow shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={0.1} className="lg:col-span-6">
            <SpotlightCard className="p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-edge">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl border border-edge bg-night text-glow flex items-center justify-center">
                    <Info className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-fg">Why did I get this order?</h3>
                    <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">Order O0042, HSR Sector 2</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full border border-edge bg-night font-mono text-[11px] uppercase tracking-[0.14em] text-glow">
                  Verified safe
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 px-3.5 rounded-2xl bg-night border border-edge text-xs">
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">Rider</div>
                  <div className="mt-0.5 font-medium text-fg">R52</div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">Fatigue index</div>
                  <div className="mt-0.5 font-medium text-fg tabular-nums">0.28 (low)</div>
                </div>
                <div>
                  <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">Speed cap</div>
                  <div className="mt-0.5 font-medium text-fg tabular-nums">25 km/h</div>
                </div>
              </div>

              <ul className="mt-5 space-y-2.5">
                {ORDER_REASONS.map((reason) => (
                  <li key={reason} className="flex items-start gap-2.5 text-sm leading-[1.55] text-haze">
                    <span className="w-1.5 h-1.5 rounded-full bg-glow shrink-0 mt-2" aria-hidden="true" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 pt-4 border-t border-edge flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-haze">
                <span>Next mandatory break in 1 h 42 m</span>
                <span className="tabular-nums">Decision log #99412</span>
              </div>
            </SpotlightCard>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
