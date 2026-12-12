import { MessageSquare, Sparkles } from 'lucide-react';
import { useResults, type ResultsFile } from '../../lib/results';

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
    <section id="copilot" className="border-b border-line bg-mist/40">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-[72px] md:py-[128px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-5">
            <h2 className="text-[32px] sm:text-[36px] lg:text-[48px] font-semibold tracking-[-0.03em] leading-[1.1] text-ink">
              Test what-ifs before the storm hits
            </h2>
            <p className="mt-4 text-base leading-[1.6] text-slate">
              The AI Ops Copilot stays out of the 15-second dispatch critical path. Instead, shift leads ask questions in plain language; the copilot forks the live simulation, evaluates candidate policies, and returns measured before-and-after KPIs for approval.
            </p>
            <p className="mt-4 text-sm text-faint tabular-nums">
              {ex
                ? `Fleet tables are encoded in TOON instead of JSON, cutting prompt tokens by ${ex.tokens.saved_pct.toFixed(0)}% (${ex.tokens.json} to ${ex.tokens.toon}) on this snapshot. The same tools are exposed over MCP.`
                : 'Fleet tables are encoded in TOON instead of JSON to cut prompt tokens. The same tools are exposed over MCP.'}
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-[12px] border border-line bg-paper shadow-soft overflow-hidden">
              <div className="px-5 py-3.5 border-b border-line bg-mist/60 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm font-medium text-ink">
                  <Sparkles className="w-4 h-4 text-teal" aria-hidden="true" />
                  <span>Ops Copilot</span>
                </div>
                <span className="text-xs text-faint tabular-nums">60-min forked simulation</span>
              </div>

              <div className="p-4 sm:p-6 space-y-5">
                {/* User prompt */}
                <div className="flex items-start gap-3">
                  <div className="w-7 h-7 rounded-[6px] bg-mist border border-line flex items-center justify-center shrink-0 mt-0.5">
                    <MessageSquare className="w-3.5 h-3.5 text-slate" aria-hidden="true" />
                  </div>
                  <div className="rounded-[12px] bg-mist border border-line px-4 py-3 text-sm sm:text-base text-ink font-medium">
                    {ex?.question ?? 'What if it pours in Koramangala at 7 pm and 8 riders log off?'}
                  </div>
                </div>

                {/* Copilot response */}
                <div className="rounded-[12px] border border-line bg-paper p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {ex ? `Recommended: ${ex.recommended} (tested on a fork, seed 7)` : 'Testing on a fork of the simulation'}
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-[6px] bg-teal-soft text-teal font-medium">
                      Awaiting operator approval
                    </span>
                  </div>

                  <ol className="space-y-2 text-sm leading-[1.55] text-slate list-decimal pl-5">
                    {PLAN_STEPS.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>

                  <div className="pt-3 border-t border-line">
                    <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)] gap-2 text-xs text-faint pb-2">
                      <span>Metric</span>
                      <span className="text-right">Unchanged ops</span>
                      <span className="text-right text-teal font-medium">With plan</span>
                    </div>
                    <div className="divide-y divide-line">
                      {COMPARISON.map((row) => (
                        <div key={row.metric} className="py-2 grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)] gap-2 text-xs sm:text-sm tabular-nums items-center">
                          <span className="text-slate">{row.metric}</span>
                          <span className="text-right text-faint">{row.before}</span>
                          <span className="text-right font-semibold text-ink">{row.after}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
