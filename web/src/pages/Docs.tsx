import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Check, Copy, Cpu, Terminal, Wrench } from 'lucide-react';
import { Nav } from '../components/landing/Nav';
import { FooterCta } from '../components/landing/FooterCta';
import { Reveal, SectionEyebrow, SpotlightCard } from '../components/landing/SpotlightCard';

type DocTab = 'quickstart' | 'api' | 'mcp' | 'evaluation' | 'simplifications';

const TABS: { id: DocTab; label: string; badge: string }[] = [
  { id: 'quickstart', label: 'Quickstart & Setup', badge: 'Local' },
  { id: 'api', label: 'REST & WebSocket API', badge: 'FastAPI' },
  { id: 'mcp', label: 'MCP Copilot & TOON', badge: '5 tools' },
  { id: 'evaluation', label: 'Reproducible Evaluation', badge: '10 seeds' },
  { id: 'simplifications', label: 'Open Simplifications', badge: 'Honesty' },
];

function CodeBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-edge bg-night">
      <div className="flex items-center justify-between border-b border-edge bg-night-3/40 px-4 py-2">
        <span className="font-mono text-[11px] text-haze">{title}</span>
        <button
          type="button"
          onClick={onCopy}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-mono text-[11px] text-haze hover:bg-fg/5 hover:text-fg transition-colors"
        >
          {copied ? <Check className="h-3 w-3 text-glow" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12.5px] leading-relaxed text-fg/90">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const ENDPOINTS = [
  { method: 'GET', path: '/api/results', desc: 'Precomputed 10-seed benchmark, ablation, full-day, and stress test JSON.' },
  { method: 'GET', path: '/api/scenarios', desc: 'List of the 7 Bengaluru South scenarios with tags and parameters.' },
  { method: 'GET', path: '/api/system', desc: 'Live solver, road matrix, ETA conformal calibration, and forecaster status.' },
  { method: 'POST', path: '/api/sim/compare', desc: 'Run Baseline vs RushLess on identical orders for a given scenario and seed.' },
  { method: 'POST', path: '/api/sim/ablation', desc: 'Run cumulative per-lever ablation for a scenario and seed.' },
  { method: 'POST', path: '/api/sim/judge', desc: 'Multi-seed judge sweep returning per-seed deltas and seed hash.' },
  { method: 'POST', path: '/api/eta/quote', desc: 'Checkout store selection and 90% CQR ETA window (with Gate-Meet toggle).' },
  { method: 'POST', path: '/api/copilot', desc: 'What-if policy evaluation over a forked simulation.' },
  { method: 'GET', path: '/api/decisions/summary', desc: 'DuckDB analytical summary over Parquet decision logs.' },
  { method: 'WS', path: '/ws/live', desc: 'Real-time 15s tick stream (falls back to POST /api/live/chunk on serverless).' },
];

export function Docs() {
  const [activeTab, setActiveTab] = useState<DocTab>('quickstart');

  return (
    <div className="min-h-screen bg-night text-fg antialiased selection:bg-glow/25 selection:text-fg">
      <Nav />

      <main>
        {/* Hero */}
        <section className="band relative overflow-hidden pt-28 pb-14 md:pt-36 md:pb-20">
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-70" aria-hidden="true" />
          <div className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6">
            <Reveal>
              <SectionEyebrow>Documentation</SectionEyebrow>
              <h1 className="mt-4 max-w-[760px] text-[36px] sm:text-[52px] lg:text-[62px] font-normal tracking-[-0.045em] leading-[1.03]">
                Run, inspect, and{' '}
                <span className="text-gradient-glow">verify every claim.</span>
              </h1>
              <p className="mt-5 max-w-[580px] text-[15px] sm:text-[16px] leading-[1.65] text-fg/75">
                Everything needed to boot the FastAPI + Vite control room locally, connect an MCP
                client to the Copilot, or regenerate the 10-seed evaluation from scratch.
              </p>
            </Reveal>
          </div>
        </section>

        {/* Docs Workspace */}
        <section className="mx-auto max-w-[1100px] px-4 sm:px-6 py-12 md:py-20">
          <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
            <aside aria-label="Documentation sections" className="space-y-1.5">
              {TABS.map((tab) => {
                const active = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow ${
                      active
                        ? 'border-glow/60 bg-night-2 text-fg font-medium'
                        : 'border-transparent text-haze hover:border-edge hover:bg-night-2/50 hover:text-fg'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-haze">
                      {tab.badge}
                    </span>
                  </button>
                );
              })}

              <div className="pt-4">
                <Link
                  to="/github"
                  className="flex items-center justify-between rounded-xl border border-edge bg-night-2/40 px-3.5 py-2.5 text-xs text-fg/85 hover:border-fg/20 transition-colors"
                >
                  <span>Browse repository</span>
                  <span className="font-mono text-glow">/github →</span>
                </Link>
              </div>
            </aside>

            <SpotlightCard className="p-6 sm:p-8">
              {activeTab === 'quickstart' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2.5 text-glow font-mono text-xs uppercase tracking-[0.12em]">
                    <Terminal className="h-4 w-4" />
                    Local development
                  </div>
                  <h2 className="text-2xl font-medium tracking-[-0.025em]">
                    Start backend & frontend
                  </h2>
                  <p className="text-sm leading-relaxed text-haze">
                    RushLess runs a FastAPI backend on port <code className="text-fg">8000</code>{' '}
                    and a Vite React 19 frontend on port <code className="text-fg">5173</code>. On
                    Windows, <code className="text-fg">./start.ps1</code> launches both.
                  </p>
                  <CodeBlock
                    title="Backend (FastAPI + PyVRP + LightGBM)"
                    code={`pip install -r backend/requirements.txt\ncd backend && uvicorn app:app --port 8000`}
                  />
                  <CodeBlock
                    title="Frontend (React 19 + Vite + deck.gl)"
                    code={`cd web && npm install && npm run dev`}
                  />
                  <CodeBlock
                    title="Docker Compose (port 8080) & Pytest"
                    code={`docker compose up --build\n\n# Run backend test suite\ncd backend && python -m pytest -q`}
                  />
                </div>
              )}

              {activeTab === 'api' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2.5 text-glow font-mono text-xs uppercase tracking-[0.12em]">
                    <Cpu className="h-4 w-4" />
                    HTTP & WebSocket surface
                  </div>
                  <h2 className="text-2xl font-medium tracking-[-0.025em]">
                    Core backend endpoints
                  </h2>
                  <p className="text-sm leading-relaxed text-haze">
                    All endpoints are served by <code className="text-fg">backend/app.py</code>{' '}
                    (and deployed at <code className="text-fg">/api/*</code> via{' '}
                    <code className="text-fg">vercel.json</code>).
                  </p>
                  <div className="divide-y divide-edge rounded-xl border border-edge bg-night/50">
                    {ENDPOINTS.map((ep) => (
                      <div
                        key={ep.path}
                        className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4"
                      >
                        <span className="inline-flex w-14 shrink-0 justify-center rounded-md border border-glow/30 bg-glow/10 px-2 py-0.5 font-mono text-[11px] font-medium text-glow">
                          {ep.method}
                        </span>
                        <code className="shrink-0 font-mono text-xs text-fg sm:w-52">{ep.path}</code>
                        <span className="text-xs text-haze">{ep.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'mcp' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2.5 text-glow font-mono text-xs uppercase tracking-[0.12em]">
                    <Wrench className="h-4 w-4" />
                    Model Context Protocol
                  </div>
                  <h2 className="text-2xl font-medium tracking-[-0.025em]">
                    MCP Copilot & TOON encoding
                  </h2>
                  <p className="text-sm leading-relaxed text-haze">
                    The AI Ops Copilot is exposed as a standalone MCP server in{' '}
                    <code className="text-fg">backend/mcp_server.py</code>. State context is
                    serialized in <strong>TOON</strong> (~60% fewer tokens than JSON), and narration
                    uses Gemini (<code className="text-fg">GEMINI_API_KEY</code>) or Ollama when
                    configured, with a deterministic template fallback.
                  </p>
                  <CodeBlock
                    title="Launch MCP server (Claude Desktop / MCP clients)"
                    code={`cd backend && python mcp_server.py`}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      { name: 'inject_event', desc: 'Inject rain, rider drop-offs, or store stock-outs into a fork.' },
                      { name: 'fork_sim', desc: 'Clone the active simulator tick without mutating live state.' },
                      { name: 'compare_kpis', desc: 'Diff avg minutes, on-time %, cost/order, and ETA MAE.' },
                      { name: 'test_policies', desc: 'Evaluate candidate dispatch policies across the fork.' },
                      { name: 'explain_order', desc: 'Inspect exact store, batch, and rider reasoning for an order.' },
                    ].map((tool) => (
                      <div key={tool.name} className="rounded-xl border border-edge bg-night/50 p-3.5">
                        <code className="font-mono text-xs text-glow">{tool.name}</code>
                        <p className="mt-1 text-xs leading-relaxed text-haze">{tool.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'evaluation' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2.5 text-glow font-mono text-xs uppercase tracking-[0.12em]">
                    <BookOpen className="h-4 w-4" />
                    Reproducibility
                  </div>
                  <h2 className="text-2xl font-medium tracking-[-0.025em]">
                    Rebuild matrices, models & 10-seed sweep
                  </h2>
                  <p className="text-sm leading-relaxed text-haze">
                    Every published metric in <code className="text-fg">docs/RESULTS.md</code> and{' '}
                    <code className="text-fg">backend/rushless/data/results.json</code> is generated
                    from seed hash <code className="text-fg">f82c12577c31</code>.
                  </p>
                  <CodeBlock
                    title="Rebuild offline artifacts & run evaluation (~10 min total)"
                    code={`pip install -r backend/requirements-offline.txt\ncd backend\npython -m rushless.build_matrix   # OSM + H3 road matrices (~4 min)\npython -m rushless.forecast       # LightGBM vs Chronos-2 benchmark\npython -m rushless.eta            # ETA quantile models + CQR\npython -m rushless.evaluate       # 10-seed sweep, ablation, stress test (~6 min)`}
                  />
                  <CodeBlock
                    title="Switch demand forecaster to Chronos-2"
                    code={`RUSHLESS_FORECASTER=chronos2 uvicorn app:app --port 8000`}
                  />
                </div>
              )}

              {activeTab === 'simplifications' && (
                <div className="space-y-6">
                  <div className="flex items-center gap-2.5 text-glow font-mono text-xs uppercase tracking-[0.12em]">
                    <BookOpen className="h-4 w-4" />
                    Scope & assumptions
                  </div>
                  <h2 className="text-2xl font-medium tracking-[-0.025em]">
                    Simplifications we are open about
                  </h2>
                  <p className="text-sm leading-relaxed text-haze">
                    To keep the benchmark fair and verifiable, both Baseline and RushLess run under
                    the exact same physical and data assumptions:
                  </p>
                  <ul className="space-y-3 text-sm text-fg/85">
                    {[
                      'Orders and riders are simulated using seeded Poisson demand over six Bengaluru South hotspots, Zipf baskets, 4 dark stores, and 2 e-carts.',
                      'Traffic uses a fixed OpenStreetMap drive graph with a deterministic rain slowdown (−15%) rather than a live traffic feed.',
                      'Flood spots are five known waterlogging points in HSR / Koramangala / BTM rather than a live BBMP sensor feed.',
                      'The LightGBM ETA and demand forecast models are trained on simulator output, so their reported accuracy is accuracy against the simulator.',
                    ].map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-3 rounded-xl border border-edge bg-night/50 p-4"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-glow" />
                        <span className="leading-relaxed text-haze">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </SpotlightCard>
          </div>
        </section>
      </main>

      <FooterCta />
    </div>
  );
}
