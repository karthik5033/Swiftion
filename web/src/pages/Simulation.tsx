import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Play,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { Nav } from '../components/landing/Nav';
import { FooterCta } from '../components/landing/FooterCta';
import { Reveal, SectionEyebrow, SpotlightCard } from '../components/landing/SpotlightCard';
import { api } from '../lib/api';
import { useResults } from '../lib/results';
import type { AblationStep, ScenarioItem, SimCompareResult } from '../lib/types';

const FALLBACK_SCENARIOS: ScenarioItem[] = [
  {
    id: 'normal_weekday',
    name: 'Normal weekday',
    description: 'A regular evening peak across HSR, Koramangala and BTM.',
    tags: ['baseline'],
  },
  {
    id: 'monsoon_evening',
    name: 'Monsoon evening',
    description:
      'Heavy rain from 6 to 8 pm: demand up 15%, roads 15% slower, flood spots active, 8% of riders log off.',
    tags: ['weather'],
  },
  {
    id: 'rider_shortage',
    name: 'Rider shortage',
    description: 'A fifth of riders are absent for the whole evening.',
    tags: ['supply'],
  },
  {
    id: 'stockout_store2',
    name: 'Stock-out at Koramangala',
    description: 'Milk, bread and eggs run out at the Koramangala store at 6 pm.',
    tags: ['inventory'],
  },
  {
    id: 'match_night',
    name: 'Match night',
    description: 'Orders jump 45% from 7 pm when the match starts.',
    tags: ['demand'],
  },
  {
    id: 'gated_peak',
    name: 'Gated high-rise peak',
    description: '70% of orders go to gated apartment towers with slow gates and lifts.',
    tags: ['last-100m'],
  },
  {
    id: 'combined_chaos',
    name: 'Combined chaos',
    description: 'Monsoon, rider shortage, a stock-out and a match surge at once.',
    tags: ['stress'],
  },
];

export function Simulation() {
  const results = useResults();
  const [scenarios, setScenarios] = useState<ScenarioItem[]>(FALLBACK_SCENARIOS);
  const [selectedId, setSelectedId] = useState<string>('monsoon_evening');
  const [seed, setSeed] = useState<number>(1);
  const [running, setRunning] = useState<boolean>(false);
  const [liveCompare, setLiveCompare] = useState<SimCompareResult | null>(null);
  const [ablation, setAblation] = useState<AblationStep[] | null>(null);
  const [sourceLabel, setSourceLabel] = useState<string>('10-seed benchmark');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    api
      .scenarios()
      .then((list) => {
        if (Array.isArray(list) && list.length > 0) setScenarios(list);
      })
      .catch(() => null);
  }, []);

  const activeScenario = scenarios.find((s) => s.id === selectedId) ?? scenarios[0];
  const benchScenario = results?.scenarios?.[selectedId];
  const benchAblation = results?.ablation?.[selectedId];

  const handleRunLive = async () => {
    setRunning(true);
    setErrorMsg(null);
    try {
      const [cmp, abl] = await Promise.all([
        api.simCompare({ scenario: selectedId, seed }),
        api.simAblation({ scenario: selectedId, seed }),
      ]);
      setLiveCompare(cmp);
      setAblation(abl.steps);
      setSourceLabel(`Live run · seed ${seed}`);
    } catch {
      setLiveCompare(null);
      setAblation(null);
      setSourceLabel('10-seed benchmark');
      setErrorMsg(
        'Live simulator backend is offline — showing verified 10-seed benchmark data for this scenario.',
      );
    } finally {
      setRunning(false);
    }
  };

  // Clear live result when scenario changes so user sees matching benchmark until they run
  const selectScenario = (id: string) => {
    setSelectedId(id);
    setLiveCompare(null);
    setAblation(null);
    setErrorMsg(null);
    setSourceLabel('10-seed benchmark');
  };

  const baseAvg = liveCompare?.baseline.kpi.avg_min ?? benchScenario?.baseline.avg_min.mean;
  const rushAvg = liveCompare?.rushless.kpi.avg_min ?? benchScenario?.rushless.avg_min.mean;
  const baseOnTime =
    liveCompare?.baseline.kpi.on_time_pct ?? benchScenario?.baseline.on_time_pct.mean;
  const rushOnTime =
    liveCompare?.rushless.kpi.on_time_pct ?? benchScenario?.rushless.on_time_pct.mean;
  const baseCost =
    liveCompare?.baseline.kpi.cost_per_order ?? benchScenario?.baseline.cost_per_order.mean;
  const rushCost =
    liveCompare?.rushless.kpi.cost_per_order ?? benchScenario?.rushless.cost_per_order.mean;
  const rushEtaMae = liveCompare?.rushless.kpi.eta_mae ?? benchScenario?.rushless.eta_mae.mean;

  const activeAblation: AblationStep[] =
    ablation ??
    (benchAblation
      ? benchAblation.map((s) => ({ lever: s.lever, avg_min: s.avg_min }))
      : []);

  const maxAblationMin =
    activeAblation.length > 0 ? Math.max(...activeAblation.map((s) => s.avg_min), 1) : 1;

  return (
    <div className="min-h-screen bg-night text-fg antialiased selection:bg-glow/25 selection:text-fg">
      <Nav />

      <main>
        {/* Hero */}
        <section className="band relative overflow-hidden pt-28 pb-14 md:pt-36 md:pb-20">
          <div className="pointer-events-none absolute inset-0 bg-grid opacity-70" aria-hidden="true" />
          <div className="relative z-10 mx-auto max-w-[1100px] px-4 sm:px-6">
            <Reveal>
              <SectionEyebrow>Interactive simulation</SectionEyebrow>
              <h1 className="mt-4 max-w-[780px] text-[36px] sm:text-[52px] lg:text-[62px] font-normal tracking-[-0.045em] leading-[1.03]">
                Identical orders, same 54 riders,{' '}
                <span className="text-gradient-glow">two dispatchers.</span>
              </h1>
              <p className="mt-5 max-w-[600px] text-[15px] sm:text-[16px] leading-[1.65] text-fg/75">
                Pick any Bengaluru South stress scenario and seed to run the Baseline ghost fleet
                against RushLess—or inspect the reproducible 10-seed benchmark and per-lever
                ablation breakdown.
              </p>
            </Reveal>
          </div>
        </section>

        {/* Interactive Controls + Comparison */}
        <section className="mx-auto max-w-[1100px] px-4 sm:px-6 py-12 md:py-20">
          <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
            {/* Scenario & Seed Selector */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze">
                  1 · Choose scenario
                </span>
                <span className="font-mono text-[11px] text-haze">17:30–20:30 peak</span>
              </div>

              <div className="space-y-2" role="radiogroup" aria-label="Simulation scenario">
                {scenarios.map((sc) => {
                  const selected = sc.id === selectedId;
                  return (
                    <button
                      key={sc.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => selectScenario(sc.id)}
                      className={`w-full text-left rounded-xl border px-4 py-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow ${
                        selected
                          ? 'border-glow/60 bg-night-2 shadow-[0_0_24px_rgb(var(--glow)/0.1)]'
                          : 'border-edge bg-night-2/40 hover:border-fg/20 hover:bg-night-2/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-fg">{sc.name}</span>
                        {sc.tags[0] && (
                          <span className="rounded-full border border-edge bg-night-3/70 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-haze">
                            {sc.tags[0]}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-haze line-clamp-2">
                        {sc.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <SpotlightCard className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="sim-seed"
                    className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-haze"
                  >
                    <Sliders className="h-3.5 w-3.5 text-glow" />
                    Seed (1–10)
                  </label>
                  <select
                    id="sim-seed"
                    value={seed}
                    onChange={(e) => setSeed(Number(e.target.value))}
                    className="rounded-lg border border-edge bg-night px-3 py-1.5 font-mono text-xs text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                      <option key={n} value={n}>
                        Seed #{n}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleRunLive}
                  disabled={running}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-fg px-4 py-2.5 text-sm font-medium text-night hover:bg-fg/90 disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
                >
                  {running ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Running simulation…
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Run live comparison
                    </>
                  )}
                </button>
              </SpotlightCard>
            </div>

            {/* Results & Ablation */}
            <div className="space-y-6">
              <SpotlightCard className="p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-edge pb-5">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-glow">
                      <Activity className="h-3.5 w-3.5" />
                      {sourceLabel}
                    </div>
                    <h2 className="mt-1.5 text-2xl font-medium tracking-[-0.025em] text-fg">
                      {activeScenario.name}
                    </h2>
                    <p className="mt-1 text-sm text-haze">{activeScenario.description}</p>
                  </div>
                  {benchScenario?.check?.meets_brief && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-glow/40 bg-glow/10 px-3 py-1 font-mono text-[11px] text-glow">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Meets brief
                    </span>
                  )}
                </div>

                {errorMsg && (
                  <div className="mt-4 rounded-lg border border-edge bg-night-3/60 px-4 py-2.5 text-xs text-haze">
                    {errorMsg}
                  </div>
                )}

                {/* 4 KPI cards */}
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-edge bg-night/50 p-4">
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-haze">
                      Average delivery time
                    </div>
                    <div className="mt-2 flex items-baseline gap-2.5 tnum">
                      <span className="text-2xl font-medium text-fg">
                        {rushAvg != null ? `${rushAvg.toFixed(1)} min` : '—'}
                      </span>
                      <span className="text-xs text-haze line-through">
                        {baseAvg != null ? `${baseAvg.toFixed(1)} min` : ''}
                      </span>
                      {baseAvg != null && rushAvg != null && (
                        <span className="ml-auto rounded-md bg-glow/15 px-2 py-0.5 font-mono text-xs text-glow">
                          −{(((baseAvg - rushAvg) / baseAvg) * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-edge bg-night/50 p-4">
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-haze">
                      On-time within 15 min
                    </div>
                    <div className="mt-2 flex items-baseline gap-2.5 tnum">
                      <span className="text-2xl font-medium text-fg">
                        {rushOnTime != null ? `${rushOnTime.toFixed(1)}%` : '—'}
                      </span>
                      <span className="text-xs text-haze">
                        from {baseOnTime != null ? `${baseOnTime.toFixed(1)}%` : '—'}
                      </span>
                      {baseOnTime != null && rushOnTime != null && (
                        <span className="ml-auto rounded-md bg-glow/15 px-2 py-0.5 font-mono text-xs text-glow">
                          +{(rushOnTime - baseOnTime).toFixed(1)} pts
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-edge bg-night/50 p-4">
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-haze">
                      Cost per order
                    </div>
                    <div className="mt-2 flex items-baseline gap-2.5 tnum">
                      <span className="text-2xl font-medium text-fg">
                        {rushCost != null ? `₹${rushCost.toFixed(1)}` : '—'}
                      </span>
                      <span className="text-xs text-haze line-through">
                        {baseCost != null ? `₹${baseCost.toFixed(1)}` : ''}
                      </span>
                      {baseCost != null && rushCost != null && (
                        <span className="ml-auto rounded-md bg-glow/15 px-2 py-0.5 font-mono text-xs text-glow">
                          −₹{(baseCost - rushCost).toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-edge bg-night/50 p-4">
                    <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-haze">
                      ETA error (MAE)
                    </div>
                    <div className="mt-2 flex items-baseline gap-2.5 tnum">
                      <span className="text-2xl font-medium text-fg">
                        {rushEtaMae != null ? `${rushEtaMae.toFixed(2)} min` : '—'}
                      </span>
                      <span className="ml-auto font-mono text-xs text-haze">90% CQR target</span>
                    </div>
                  </div>
                </div>

                {/* Lever Ablation */}
                <div className="mt-8 border-t border-edge pt-6">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-medium text-fg">
                      Cumulative lever ablation (avg minutes)
                    </h3>
                    <span className="font-mono text-[11px] text-haze">Baseline → Full RushLess</span>
                  </div>

                  {activeAblation.length > 0 ? (
                    <div className="mt-4 space-y-2.5">
                      {activeAblation.map((step, idx) => {
                        const pct = Math.max(8, (step.avg_min / maxAblationMin) * 100);
                        const isLast = idx === activeAblation.length - 1;
                        return (
                          <div key={step.lever} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className={isLast ? 'font-medium text-glow' : 'text-fg/85'}>
                                {step.lever}
                              </span>
                              <span className="font-mono text-haze tnum">
                                {step.avg_min.toFixed(1)} min
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-night-3/70">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isLast ? 'bg-glow' : 'bg-fg/35'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-haze">
                      Loading ablation steps or run a live comparison above.
                    </p>
                  )}
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-edge pt-5">
                  <p className="text-xs text-haze">
                    Want the live deck.gl map, chaos injectors, and per-order decision trace?
                  </p>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-lg bg-fg px-4 py-2 text-xs font-medium text-night hover:bg-fg/90 transition-colors"
                  >
                    Open live control room
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </SpotlightCard>
            </div>
          </div>
        </section>
      </main>

      <FooterCta />
    </div>
  );
}
