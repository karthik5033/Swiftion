import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Code2, Copy, FolderTree, GitBranch, Terminal } from 'lucide-react';
import { Nav } from '../components/landing/Nav';
import { FooterCta } from '../components/landing/FooterCta';
import { Reveal, SectionEyebrow, SpotlightCard } from '../components/landing/SpotlightCard';

const REPO_URL = 'https://github.com/karthik5033/RushLess';

const TREE_ITEMS = [
  { path: 'backend/app.py', desc: 'FastAPI REST + WebSocket server' },
  { path: 'backend/mcp_server.py', desc: 'MCP server exposing the 5 copilot tools' },
  { path: 'backend/rushless/engine.py', desc: '15 s tick simulator, dispatch & 7 levers' },
  { path: 'backend/rushless/vrp.py', desc: 'PyVRP rolling-horizon batching + Hungarian matching' },
  { path: 'backend/rushless/geo.py', desc: '329 H3 res-9 cells, road matrices & flood routing' },
  { path: 'backend/rushless/eta.py', desc: 'LightGBM quantile ETA + CQR conformal calibration' },
  { path: 'backend/rushless/forecast.py', desc: 'LightGBM demand forecaster + Chronos-2 benchmark' },
  { path: 'backend/rushless/copilot.py', desc: 'What-if copilot, TOON encoder & policy testing' },
  { path: 'backend/rushless/decision_log.py', desc: 'Parquet + DuckDB decision log' },
  { path: 'backend/rushless/evaluate.py', desc: '10-seed sweep, ablation, full-day & stress test' },
  { path: 'web/', desc: 'React 19 + TypeScript + Vite + deck.gl + Three.js' },
  { path: 'docs/RESULTS.md', desc: 'Full 10-seed evaluation tables (seed hash f82c12577c31)' },
];

export function GitHub() {
  const [copied, setCopied] = useState(false);
  const cloneCmd = `git clone ${REPO_URL}.git rushless && cd rushless`;

  const copyClone = () => {
    navigator.clipboard?.writeText(cloneCmd).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="min-h-screen bg-night text-fg antialiased selection:bg-glow/25 selection:text-fg">
      <Nav />

      <main>
        {/* Hero */}
        <section className="band relative overflow-hidden pt-28 pb-14 md:pt-36 md:pb-20">
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-70" aria-hidden="true" />
          <div className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6">
            <Reveal>
              <SectionEyebrow>Open source repository</SectionEyebrow>
              <h1 className="mt-4 max-w-[780px] text-[36px] sm:text-[52px] lg:text-[62px] font-normal tracking-[-0.045em] leading-[1.03]">
                RushLess ·{' '}
                <span className="text-gradient-glow">Open Source</span>
              </h1>
              <p className="mt-5 max-w-[600px] text-[15px] sm:text-[16px] leading-[1.65] text-fg/75">
                Full source code for RushLess—built for CodeRED'26 (MyStartupWave, PS 02 HyperSpeed
                Quick Commerce) by team MODIfication. Includes the PyVRP + LightGBM simulator, MCP
                copilot, evaluation suite, and React control room.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href={REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-fg px-5 py-2.5 text-sm font-medium text-night hover:bg-fg/90 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                >
                  View on GitHub
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                <Link
                  to="/docs"
                  className="inline-flex items-center gap-2 rounded-lg border border-edge bg-night-2/70 px-5 py-2.5 text-sm text-fg hover:bg-fg/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                >
                  Read setup docs
                </Link>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Clone + Repo Structure */}
        <section className="mx-auto max-w-[1100px] px-4 sm:px-6 py-12 md:py-20 space-y-8">
          <div className="grid gap-6 md:grid-cols-2">
            <SpotlightCard className="p-6">
              <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-glow">
                <Terminal className="h-3.5 w-3.5" />
                Clone & run
              </div>
              <h2 className="mt-2 text-lg font-medium text-fg">Get started in 30 seconds</h2>
              <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-edge bg-night px-4 py-3">
                <code className="overflow-x-auto font-mono text-xs text-fg/90 whitespace-nowrap">
                  {cloneCmd}
                </code>
                <button
                  type="button"
                  onClick={copyClone}
                  aria-label="Copy git clone command"
                  className="shrink-0 rounded-md p-1.5 text-haze hover:bg-fg/5 hover:text-fg transition-colors"
                >
                  {copied ? <Check className="h-4 w-4 text-glow" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-haze">
                Precomputed H3 road matrices (<code className="text-fg">h3_matrix.npz</code>),
                trained LightGBM models, and <code className="text-fg">results.json</code> are
                committed so the app boots immediately without offline rebuilds.
              </p>
            </SpotlightCard>

            <SpotlightCard className="p-6">
              <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-glow">
                <GitBranch className="h-3.5 w-3.5" />
                Verification
              </div>
              <h2 className="mt-2 text-lg font-medium text-fg">Tests & reproducible seed hash</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-edge bg-night/50 p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-haze">
                    Seed hash
                  </div>
                  <div className="mt-1 font-mono text-fg">f82c12577c31</div>
                </div>
                <div className="rounded-xl border border-edge bg-night/50 p-3">
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-haze">
                    Test suite
                  </div>
                  <div className="mt-1 font-mono text-fg">pytest -q</div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <a
                  href={`${REPO_URL}/blob/main/docs/RESULTS.md`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-glow hover:underline"
                >
                  docs/RESULTS.md <ArrowUpRight className="h-3 w-3" />
                </a>
                <span className="text-haze">·</span>
                <a
                  href={`${REPO_URL}/blob/main/README.md`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-glow hover:underline"
                >
                  README.md <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>
            </SpotlightCard>
          </div>

          <SpotlightCard className="p-6 sm:p-8">
            <div className="flex items-center justify-between gap-4 border-b border-edge pb-4">
              <div className="flex items-center gap-2.5">
                <FolderTree className="h-4 w-4 text-glow" />
                <h2 className="text-lg font-medium text-fg">Repository map</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-haze">
                <Code2 className="h-3.5 w-3.5" />
                Python + TypeScript
              </span>
            </div>

            <div className="mt-4 divide-y divide-edge">
              {TREE_ITEMS.map((item) => (
                <div
                  key={item.path}
                  className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <code className="font-mono text-xs text-fg">{item.path}</code>
                  <span className="text-xs text-haze">{item.desc}</span>
                </div>
              ))}
            </div>
          </SpotlightCard>
        </section>
      </main>

      <FooterCta />
    </div>
  );
}
