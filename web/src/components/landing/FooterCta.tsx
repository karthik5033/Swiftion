import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal, SectionEyebrow } from './SpotlightCard';

const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Six levers', to: '/#product' },
      { label: 'How it works', to: '/#how-it-works' },
      { label: 'Results', to: '/#results' },
      { label: 'Rider safety', to: '/#safety' },
    ],
  },
  {
    title: 'Engineering',
    links: [
      { label: 'Architecture', to: '/architecture' },
      { label: 'Simulation', to: '/simulation' },
      { label: 'Docs', to: '/docs' },
      { label: 'GitHub', to: '/github' },
    ],
  },
];

export function FooterCta() {
  return (
    <div className="band">
      <section className="relative overflow-hidden">
        {/* dusk-sky backdrop with a dot-matrix haze, standing in for the reference's photo */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgb(var(--night)) 0%, rgb(46 58 52) 55%, rgb(92 116 96) 100%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-dots opacity-50 [mask-image:radial-gradient(70%_60%_at_70%_85%,#000,transparent)]"
          aria-hidden="true"
        />

        <Reveal className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6 py-28 md:py-36">
          <SectionEyebrow>Control room</SectionEyebrow>
          <h2 className="mt-4 max-w-[640px] text-[36px] sm:text-[48px] lg:text-[60px] font-normal tracking-[-0.045em] leading-[1.03]">
            Inspect a live shift.
            <br /> <span className="text-gradient-glow">Break it on purpose.</span>
          </h2>
          <p className="mt-5 max-w-[460px] text-[15px] leading-[1.65] text-fg/75">
            Run the baseline ghost fleet beside RushLess across all 7 scenarios, trigger monsoon chaos, and check every
            number against reproducible seeds.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/login"
              className="group inline-flex items-center gap-2 rounded-lg bg-fg px-5 py-2.5 text-sm font-medium text-night hover:bg-fg/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
            >
              Open control room
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <Link
              to="/architecture"
              className="inline-flex items-center rounded-lg border border-white/20 px-5 py-2.5 text-sm text-fg hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
            >
              Explore architecture
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="relative">
        <div className="mx-auto grid max-w-[1100px] gap-10 px-4 sm:px-6 py-16 md:grid-cols-[1fr_auto_auto] md:gap-20">
          <div>
            <div className="text-lg font-medium tracking-[-0.02em] text-fg">RushLess</div>
            <p className="mt-2 max-w-[260px] text-sm leading-relaxed text-haze">
              The ops brain for 15-minute delivery in Bengaluru South.
            </p>
          </div>
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">{c.title}</div>
              <ul className="mt-4 space-y-2.5">
                {c.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="text-sm text-fg/80 hover:text-fg transition-colors">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mx-auto flex max-w-[1100px] items-center justify-between border-t border-edge px-4 sm:px-6 py-6 text-[13px] text-haze">
          <span>© 2026 RushLess · Built for CodeRED'26</span>
          <Link to="/login" className="text-glow hover:underline">
            Control room
          </Link>
        </div>
      </footer>
    </div>
  );
}
