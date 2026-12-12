import { MessageSquare, Sparkles } from 'lucide-react';
import { useResults, type ResultsFile } from '../../lib/results';
import { Reveal, SectionEyebrow, SpotlightCard } from './SpotlightCard';

const DASH = '\u2014';

function example(res: ResultsFile | null) {
  const ex = res?.copilot_example;
  if (!ex) return null;
  const b = ex.baseline;
  const r = ex.rushless;
  return {
    question: ex.question,
    steps: ex.changes,
    recommended: ex.recommended,
    tokens: ex.tokens,
    rows: [
      { metric: 'Average delivery time', before: `${b.avg_min} min`, after: `${r.avg_min} min` },
      { metric: 'On-time within 15 min', before: `${b.on_time_pct}%`, after: `${r.on_time_pct}%` },
      { metric: 'Cost per order', before: `\u20b9${b.cost_per_order}`, after: `\u20b9${r.cost_per_order}` },
      { metric: 'Cancelled orders', before: `${b.cancelled}`, after: `${r.cancelled}` },
      { metric: 'Speed or break breaches', before: '0', after: '0' },
    ],
  };
}

export function CopilotPreview() {
  const ex = example(useResults());
  const PLAN_STEPS = ex?.steps ?? [DASH];
  const COMPARISON = ex?.rows ?? [];
  return (
    <section id="copilot" className="bg-night">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 md:py-32">
        <Reveal className="mx-auto max-w-[720px] text-center">
          <SectionEyebrow>AI Ops Copilot</SectionEyebrow>
          <h2 className="mt-3 text-[32px] sm:text-[36px] lg:text-[48px] font-normal tracking-[-0.035em] leading-[1.08] text-gradient">
            Test what-ifs before
            <br className="hidden sm:block" />{' '}
            <span className="text-gradient-glow">the storm hits</span>
          </h2>
          <p className="mt-4 text-[15px] leading-[1.65] text-haze">
            The AI Ops Copilot stays out of the 15-second dispatch critical path. Instead, shift leads ask questions in plain language; the copilot forks the live simulation, evaluates candidate policies, and returns measured before-and-after KPIs for approval.
          </p>
        </Reveal>

        <Reveal delay={0.1} className="mt-12 mx-auto max-w-[820px]">
          <SpotlightCard>
            <div className="px-5 py-3.5 border-b border-edge bg-night flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm font-medium text-fg">
                <Sparkles className="w-4 h-4 text-glow" aria-hidden="true" />
                <span>Ops Copilot</span>
              </div>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-haze tabular-nums">60-min forked simulation</span>
            </div>

            <div className="p-4 sm:p-6 space-y-5">
              {/* User prompt */}
              <div className="flex items-start gap-3">
                <div className="w-7 h-7 rounded-xl bg-night border border-edge flex items-center justify-center shrink-0 mt-0.5">
                  <MessageSquare className="w-3.5 h-3.5 text-haze" aria-hidden="true" />
                </div>
                <div className="rounded-2xl bg-night border border-edge px-4 py-3 text-sm sm:text-base text-fg font-medium">
                  {ex?.question ?? 'What if it pours in Koramangala at 7 pm and 8 riders log off?'}
                </div>
              </div>

              {/* Copilot response */}
              <div className="rounded-2xl border border-edge bg-night p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-fg">
                    {ex ? `Recommended: ${ex.recommended} (tested on a fork, seed 7)` : 'Testing on a fork of the simulation'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-night-2 border border-edge font-mono text-[11px] uppercase tracking-[0.14em] text-glow">
                    Awaiting operator approval
                  </span>
                </div>

                <ol className="space-y-2 text-sm leading-[1.55] text-haze list-decimal pl-5">
                  {PLAN_STEPS.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>

                <div className="pt-3 border-t border-edge">
                  <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)] gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-haze pb-2">
                    <span>Metric</span>
                    <span className="text-right">Unchanged ops</span>
                    <span className="text-right text-glow">With plan</span>
                  </div>
                  <div className="divide-y divide-edge">
                    {COMPARISON.map((row) => (
                      <div key={row.metric} className="py-2 grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)] gap-2 text-xs sm:text-sm tabular-nums items-center">
                        <span className="text-haze">{row.metric}</span>
                        <span className="text-right text-haze/70">{row.before}</span>
                        <span className="text-right font-semibold text-fg">{row.after}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </SpotlightCard>

          <p className="mt-5 text-center text-sm text-haze tabular-nums">
            {ex
              ? `Fleet tables are encoded in TOON instead of JSON, cutting prompt tokens by ${ex.tokens.saved_pct.toFixed(0)}% (${ex.tokens.json} to ${ex.tokens.toon}) on this snapshot. The same tools are exposed over MCP.`
              : 'Fleet tables are encoded in TOON instead of JSON to cut prompt tokens. The same tools are exposed over MCP.'}
          </p>
        </Reveal>
      </div>
    </section>
  );
}
