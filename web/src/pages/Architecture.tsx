import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cpu,
  Database,
  GitBranch,
  Layers,
  MapPin,
  Radar,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { Nav } from '../components/landing/Nav';
import { FooterCta } from '../components/landing/FooterCta';
import { Reveal, SectionEyebrow, SpotlightCard } from '../components/landing/SpotlightCard';
import { useResults } from '../lib/results';

interface SystemInfo {
  matrix?: { cells?: number; ratio?: number };
  solver?: { tick_s?: number; budget_ms?: number };
  eta?: { mae?: number; coverage?: number };
  forecast?: { winner?: string; mae?: number };
}

const PIPELINE_STAGES = [
  {
    id: 'geo',
    step: '01',
    title: 'OSM + H3 Road Matrix',
    file: 'backend/rushless/build_matrix.py · geo.py',
    latency: 'O(1) lookup',
    icon: MapPin,
    summary:
      'OpenStreetMap drive network for Bengaluru South (HSR Layout, Koramangala, BTM) discretized into 329 H3 resolution-9 cells with precomputed all-pairs SciPy Dijkstra matrices.',
    details: [
      'Three precomputed matrices: dry road travel time, flood-reroute matrix avoiding 5 waterlogging points, and wet-road (−15% speed) flag matrix.',
      'Median road-to-straight-line distance ratio of 1.35× captures real Bengaluru junction & one-way detours.',
      'Zero external routing API calls in the hot dispatch loop.',
    ],
  },
  {
    id: 'eta',
    step: '02',
    title: 'Checkout Store Choice & Conformal ETA',
    file: 'backend/rushless/eta.py · engine.py',
    latency: '1.7 ms mean',
    icon: Radar,
    summary:
      'At checkout, RushLess scores all 4 dark stores and 2 e-carts (Zipf top-20 stock) by total delivery time—counting picker queue, rider approach, and road travel—and quotes a calibrated 90% interval.',
    details: [
      'LightGBM point + 5%/95% quantile models trained on 18 live operational features.',
      'Split-Conformal Quantile Regression (CQR) + live adaptive conformal update guarantees ~90% interval coverage (90.3% held-out, 2.1 min MAE).',
      'Evaluates stock-out substitutions and Gate-Meet (₹10 off) eligibility in 1.7 ms against a 2,000 ms SLA.',
    ],
  },
  {
    id: 'vrp',
    step: '03',
    title: 'PyVRP Rolling-Horizon Batching',
    file: 'backend/rushless/vrp.py',
    latency: '19 ms avg / 95 ms max',
    icon: Layers,
    summary:
      'Every 15 seconds, open orders per store are solved as an Open Vehicle Routing Problem using PyVRP with a strict 250 ms budget.',
    details: [
      'Release time equals predicted pack-complete time so riders arrive right as bags seal (zero-wait handoff).',
      'Soft 15-minute SLA deadlines + same-society clustering bonus amortizes gated high-rise entry dwell.',
      'Stress-tested with 709 burst orders and 751 concurrent open orders: 19 ms average tick, 95 ms worst-case.',
    ],
  },
  {
    id: 'matching',
    step: '04',
    title: 'Fatigue-Aware Hungarian Matching',
    file: 'backend/rushless/vrp.py · engine.py',
    latency: '< 1 ms',
    icon: ShieldCheck,
    summary:
      'Routes output by PyVRP are assigned to available riders via scipy.optimize.linear_sum_assignment with a fairness & fatigue term.',
    details: [
      'Balances completed trips and active minutes across the 54-rider fleet so no rider is overworked.',
      'Hard 25 km/h speed cap and mandatory shift breaks are enforced identically in both Baseline and RushLess fleets.',
      'Pickers prioritize orders whose assigned rider is already en route.',
    ],
  },
  {
    id: 'forecast',
    step: '05',
    title: 'LightGBM Demand Repositioning',
    file: 'backend/rushless/forecast.py',
    latency: '2.62 MAE',
    icon: Zap,
    summary:
      'Idle riders are staged proactively toward H3 zones with the highest predicted 20-minute order-to-free-rider ratio.',
    details: [
      'Benchmarked against Naive (3.78 MAE) and Chronos-2 zero-shot (3.32 MAE); LightGBM achieved 2.62 MAE on held-out seeds.',
      'Chronos-2 can be toggled on at runtime via RUSHLESS_FORECASTER=chronos2.',
      'Prevents cold-start rider starvation during sudden match-night or monsoon surges.',
    ],
  },
  {
    id: 'copilot',
    step: '06',
    title: 'MCP Copilot (TOON) & DuckDB Log',
    file: 'backend/mcp_server.py · copilot.py · decision_log.py',
    latency: 'Out-of-band',
    icon: Terminal,
    summary:
      'The AI Ops Copilot never touches the 15-second dispatch critical path. Instead, it forks the live simulator over MCP to test candidate policies before human approval.',
    details: [
      'Five MCP tools: inject_event, fork_sim, compare_kpis, test_policies, and explain_order.',
      'Context is serialized in TOON format, cutting prompt token usage by ~60% compared to JSON.',
      'Every dispatch decision and ETA promise writes to Parquet (Polars) and is queried via DuckDB (/api/decisions/summary).',
    ],
  },
] as const;

const STACK_GROUPS = [
  {
    title: 'Optimization & Simulation',
    icon: Cpu,
    items: [
      'Python 3.11 + FastAPI + WebSockets',
      'PyVRP (Open-VRP rolling horizon)',
      'SciPy (linear_sum_assignment & Dijkstra)',
      'OSMnx + H3 res-9 spatial grid (329 cells)',
    ],
  },
  {
    title: 'Machine Learning & AI',
    icon: GitBranch,
    items: [
      'LightGBM (point + 5%/95% quantile ETA)',
      'Split-Conformal & Adaptive Calibration (CQR)',
      'LightGBM + Chronos-2 demand forecasting',
      'MCP Server + TOON encoding + Ollama',
    ],
  },
  {
    title: 'Data & Decision Telemetry',
    icon: Database,
    items: [
      'Polars Parquet decision & promise log',
      'DuckDB analytical SQL queries',
      'Deterministic seeded evaluation (f82c12577c31)',
      '10-seed sweep + ablation + stress suite',
    ],
  },
  {
    title: 'Control Room Frontend',
    icon: Layers,
    items: [
      'React 19 + TypeScript + Vite + Tailwind CSS',
      'deck.gl + MapLibre GL live fleet map',
      'Three.js 3D city diorama',
      'Recharts KPI & ablation visualizations',
    ],
  },
] as const;

export function Architecture() {
  const results = useResults();
  const [selectedId, setSelectedId] = useState<string>('geo');
  const [system, setSystem] = useState<SystemInfo | null>(null);

  useEffect(() => {
    fetch('/api/system')
      .then((r) => (r.ok ? (r.json() as Promise<SystemInfo>) : null))
      .then((d) => d && setSystem(d))
      .catch(() => null);
  }, []);

  const activeStage = PIPELINE_STAGES.find((s) => s.id === selectedId) ?? PIPELINE_STAGES[0];
  const ActiveIcon = activeStage.icon;

  return (
    <div className="min-h-screen bg-night text-fg antialiased selection:bg-glow/25 selection:text-fg">
      <Nav />

      <main>
        {/* Hero */}
        <section className="band relative overflow-hidden pt-28 pb-16 md:pt-36 md:pb-24">
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-70" aria-hidden="true" />
          <div className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6">
            <Reveal>
              <SectionEyebrow>System architecture</SectionEyebrow>
              <h1 className="mt-4 max-w-[780px] text-[36px] sm:text-[52px] lg:text-[64px] font-normal tracking-[-0.045em] leading-[1.03]">
                Built for 15-second reality,{' '}
                <span className="text-gradient-glow">not static routes.</span>
              </h1>
              <p className="mt-5 max-w-[600px] text-[15px] sm:text-[16px] leading-[1.65] text-fg/75">
                RushLess separates deterministic real-time operations research from out-of-band AI
                reasoning. Every 15 seconds, road matrices, LightGBM forecasts, PyVRP batching, and
                Hungarian matching run locally in under 100 ms—while the MCP copilot tests what-if
                policies on forked simulations.
              </p>

              <div className="mt-8 flex flex-wrap gap-2.5">
                {[
                  { label: 'Grid', value: `${system?.matrix?.cells ?? 329} H3 res-9 cells` },
                  { label: 'Dispatch tick', value: `${system?.solver?.tick_s ?? 15}s rolling` },
                  {
                    label: 'Max tick (751 open)',
                    value: `${results?.stress?.dispatch_tick_ms?.max?.toFixed(0) ?? '95'} ms`,
                  },
                  {
                    label: 'Checkout ETA',
                    value: `${results?.stress?.checkout_decision_ms?.mean?.toFixed(1) ?? '1.7'} ms`,
                  },
                  {
                    label: 'ETA coverage',
                    value: `${results?.eta?.test_coverage_pct?.toFixed(1) ?? '90.3'}% (90% target)`,
                  },
                ].map((pill) => (
                  <div
                    key={pill.label}
                    className="inline-flex items-center gap-2 rounded-full border border-edge bg-night-2/80 px-3.5 py-1.5 text-[12px]"
                  >
                    <span className="font-mono uppercase tracking-[0.1em] text-haze">{pill.label}</span>
                    <span className="font-medium text-fg tnum">{pill.value}</span>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Interactive 6-Stage Pipeline */}
        <section className="mx-auto max-w-[1100px] px-4 sm:px-6 py-16 md:py-24">
          <Reveal>
            <SectionEyebrow>End-to-end dataflow</SectionEyebrow>
            <h2 className="mt-3 text-[28px] sm:text-[38px] font-normal tracking-[-0.035em] leading-[1.1]">
              Six layers from checkout click to doorstep handoff
            </h2>
            <p className="mt-3 max-w-[560px] text-[15px] text-haze">
              Select any layer below to inspect its exact module, latency budget, and mathematical
              guarantees.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-6 lg:grid-cols-[360px_1fr]">
            <div className="space-y-2.5" role="tablist" aria-label="Architecture layers">
              {PIPELINE_STAGES.map((stage) => {
                const Icon = stage.icon;
                const isActive = stage.id === activeStage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedId(stage.id)}
                    className={`w-full text-left rounded-xl border px-4 py-3.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow ${
                      isActive
                        ? 'border-glow/60 bg-night-2 shadow-[0_0_24px_rgb(var(--glow)/0.1)]'
                        : 'border-edge bg-night-2/40 hover:border-fg/20 hover:bg-night-2/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-mono ${
                            isActive
                              ? 'border-glow/40 bg-glow/15 text-glow'
                              : 'border-edge bg-night-3/60 text-haze'
                          }`}
                        >
                          {stage.step}
                        </span>
                        <div>
                          <div className="text-sm font-medium text-fg">{stage.title}</div>
                          <div className="font-mono text-[11px] text-haze">{stage.latency}</div>
                        </div>
                      </div>
                      <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-glow' : 'text-haze'}`} />
                    </div>
                  </button>
                );
              })}
            </div>

            <SpotlightCard className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge pb-5">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-glow/30 bg-glow/10 text-glow">
                    <ActiveIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-glow">
                      Layer {activeStage.step} · {activeStage.latency}
                    </div>
                    <h3 className="text-xl font-medium tracking-[-0.02em] text-fg">
                      {activeStage.title}
                    </h3>
                  </div>
                </div>
                <code className="rounded-md border border-edge bg-night/70 px-2.5 py-1 font-mono text-[12px] text-haze">
                  {activeStage.file}
                </code>
              </div>

              <p className="mt-5 text-[15px] leading-[1.7] text-fg/85">{activeStage.summary}</p>

              <ul className="mt-6 space-y-3">
                {activeStage.details.map((detail) => (
                  <li key={detail} className="flex items-start gap-3 text-sm leading-relaxed text-haze">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-glow" />
                    <span>{detail}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-edge pt-5">
                <Link
                  to="/simulation"
                  className="inline-flex items-center gap-2 rounded-lg bg-fg px-4 py-2 text-xs font-medium text-night hover:bg-fg/90 transition-colors"
                >
                  Test in Simulation
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/docs"
                  className="inline-flex items-center gap-2 rounded-lg border border-edge px-4 py-2 text-xs font-medium text-fg/85 hover:bg-fg/5 transition-colors"
                >
                  Read API & MCP docs
                </Link>
              </div>
            </SpotlightCard>
          </div>
        </section>

        {/* Critical Path Separation Callout */}
        <section className="band border-y border-edge py-16 md:py-20">
          <div className="mx-auto max-w-[1100px] px-4 sm:px-6">
            <Reveal>
              <SectionEyebrow>Design principle</SectionEyebrow>
              <h2 className="mt-3 text-[28px] sm:text-[36px] font-normal tracking-[-0.035em]">
                Deterministic dispatch. Human-gated AI.
              </h2>
            </Reveal>

            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <SpotlightCard className="p-6">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-glow">
                  Hot path · every 15 seconds
                </div>
                <h3 className="mt-2 text-lg font-medium text-fg">
                  Zero LLM latency in order assignment
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-haze">
                  Store selection, conformal ETA quoting, PyVRP routing, and Hungarian rider
                  matching are 100% deterministic Python/C++ solvers. Even under a 751-order burst,
                  dispatch completes in 19 ms on average.
                </p>
              </SpotlightCard>

              <SpotlightCard className="p-6">
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-glow">
                  Advisory path · on-demand via MCP
                </div>
                <h3 className="mt-2 text-lg font-medium text-fg">
                  Forked counterfactuals before policy changes
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-haze">
                  When a shift lead asks the Copilot about a monsoon or rider drop, it clones the
                  live simulator state, runs candidate policies side-by-side, and returns measured
                  KPIs in TOON format—never mutating production state without approval.
                </p>
              </SpotlightCard>
            </div>
          </div>
        </section>

        {/* Full Stack Breakdown */}
        <section className="mx-auto max-w-[1100px] px-4 sm:px-6 py-16 md:py-24">
          <Reveal>
            <SectionEyebrow>Implementation stack</SectionEyebrow>
            <h2 className="mt-3 text-[28px] sm:text-[36px] font-normal tracking-[-0.035em]">
              Every component is inspectable and reproducible
            </h2>
          </Reveal>

          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {STACK_GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <SpotlightCard key={group.title} className="p-6">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-edge bg-night-3/70 text-glow">
                      <Icon className="h-4 w-4" />
                    </span>
                    <h3 className="text-base font-medium text-fg">{group.title}</h3>
                  </div>
                  <ul className="mt-4 space-y-2 text-sm text-haze">
                    {group.items.map((item) => (
                      <li key={item} className="flex items-center gap-2.5">
                        <span className="h-1 w-1 rounded-full bg-glow/80" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </SpotlightCard>
              );
            })}
          </div>
        </section>
      </main>

      <FooterCta />
    </div>
  );
}
