import { Check, Minus } from 'lucide-react';
import { Reveal, SectionEyebrow } from './SpotlightCard';

// Baseline = nearest store + first free rider + fixed 10-minute promise (see README).
const ROWS: { label: string; base: boolean | string; ours: boolean | string }[] = [
  { label: 'Same riders, same 25 km/h cap', base: true, ours: true },
  { label: 'Store chosen by queue, stock and road time', base: false, ours: true },
  { label: 'Same-society batching, re-solved every 15 s', base: false, ours: true },
  { label: 'Fatigue-aware rider matching', base: false, ours: true },
  { label: 'Idle riders pre-positioned from the forecast', base: false, ours: true },
  { label: 'Delivery promise', base: 'Fixed 10 min', ours: '90.3% inside window' },
  { label: 'Explains every assignment', base: false, ours: true },
];

const STACK = ['OpenStreetMap', 'H3 hexes', 'PyVRP', 'SciPy', 'LightGBM', 'Chronos-2', 'MCP', 'Ollama', 'deck.gl'];

function Cell({ v, strong }: { v: boolean | string; strong?: boolean }) {
  if (typeof v === 'string') return <span className={strong ? 'text-fg' : 'text-haze'}>{v}</span>;
  return v ? (
    <Check className={`mx-auto h-4 w-4 ${strong ? 'text-glow' : 'text-haze'}`} aria-label="Yes" />
  ) : (
    <Minus className="mx-auto h-4 w-4 text-haze/50" aria-label="No" />
  );
}

export function Compare() {
  return (
    <section className="band relative overflow-hidden">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-dots opacity-40 [mask-image:linear-gradient(to_bottom,#000,transparent)]" aria-hidden="true" />
      <div className="relative mx-auto max-w-[1100px] px-4 sm:px-6 py-24 md:py-32">
        <Reveal className="mx-auto max-w-[640px] text-center">
          <SectionEyebrow>How we stack up</SectionEyebrow>
          <h2 className="mt-4 text-[32px] sm:text-[44px] font-normal tracking-[-0.04em] leading-[1.06]">
            Same fleet as a typical dispatcher.
            <br className="hidden sm:block" /> <span className="text-gradient-glow">Fewer minutes per order.</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.65] text-haze">
            Both fleets get identical orders, the same 54 riders and the same mandatory breaks. Only the planning changes.
          </p>
        </Reveal>

        <Reveal delay={0.08} className="mt-14 overflow-x-auto">
          <table className="mx-auto w-full min-w-[560px] max-w-[860px] border-separate border-spacing-0 text-[14px]">
            <thead>
              <tr>
                <th className="w-1/2" />
                <th className="px-4 py-4 text-center font-normal text-haze">Typical dispatcher</th>
                <th className="rounded-t-xl border-x border-t border-glow/30 bg-glow/[0.07] px-4 py-4 text-center font-normal text-fg">
                  RushLess
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, i) => {
                const last = i === ROWS.length - 1;
                return (
                  <tr key={r.label}>
                    <td className="border-t border-edge py-4 pr-4 text-fg/85">{r.label}</td>
                    <td className="border-t border-edge px-4 py-4 text-center">
                      <Cell v={r.base} />
                    </td>
                    <td
                      className={`border-x border-t border-x-glow/30 border-t-edge bg-glow/[0.07] px-4 py-4 text-center ${
                        last ? 'rounded-b-xl border-b border-b-glow/30' : ''
                      }`}
                    >
                      <Cell v={r.ours} strong />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Reveal>

        <div className="mt-28 grid gap-12 lg:grid-cols-2 lg:items-center">
          <Reveal>
            <SectionEyebrow>Built on</SectionEyebrow>
            <h3 className="mt-4 text-[30px] sm:text-[38px] font-normal tracking-[-0.035em] leading-[1.08]">
              Real roads, real solvers.
              <br /> <span className="text-gradient-glow">Numbers from the simulator.</span>
            </h3>
            <p className="mt-4 max-w-[440px] text-[15px] leading-[1.65] text-haze">
              Travel times come from the OpenStreetMap drive network. The copilot calls the simulator over MCP, so every
              figure it quotes was measured, not generated.
            </p>
          </Reveal>
          <Reveal delay={0.08}>
            <ul className="grid grid-cols-3 border-l border-t border-edge">
              {STACK.map((s) => (
                <li
                  key={s}
                  className="flex h-20 items-center justify-center border-b border-r border-edge text-[15px] tracking-[-0.01em] text-fg/80 transition-colors hover:bg-white/[0.03] hover:text-fg"
                >
                  {s}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
