import clsx from 'clsx'
import { Check, Sparkles } from 'lucide-react'
import { Button, Logo } from '../ui'
import type { CopilotPlan, CopilotResponse, KpiMetrics } from '../../lib/types'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  response?: CopilotResponse
  planDismissed?: boolean
}

interface CopilotMessageProps {
  message: ChatMessage
  onApplyToLive: (plan: CopilotPlan) => void
  onDismissPlan: (id: string) => void
}

interface KpiRowSpec {
  key: keyof Pick<KpiMetrics, 'avg_min' | 'on_time_pct' | 'cost_per_order' | 'cancelled'>
  label: string
  lowerIsBetter: boolean
  formatValue: (val: number) => string
  formatDelta: (delta: number) => string
}

const KPI_ROWS: KpiRowSpec[] = [
  {
    key: 'avg_min',
    label: 'Avg delivery time',
    lowerIsBetter: true,
    formatValue: (v) => `${v.toFixed(1)} min`,
    formatDelta: (d) => `${d > 0 ? '+' : ''}${d.toFixed(1)} min`,
  },
  {
    key: 'on_time_pct',
    label: 'On-time within 15 min',
    lowerIsBetter: false,
    formatValue: (v) => `${v.toFixed(1)}%`,
    formatDelta: (d) => `${d > 0 ? '+' : ''}${d.toFixed(1)} pts`,
  },
  {
    key: 'cost_per_order',
    label: 'Cost per order',
    lowerIsBetter: true,
    formatValue: (v) => `₹${v.toFixed(1)}`,
    formatDelta: (d) => `${d > 0 ? '+₹' : d < 0 ? '-₹' : '₹'}${Math.abs(d).toFixed(1)}`,
  },
  {
    key: 'cancelled',
    label: 'Cancelled',
    lowerIsBetter: true,
    formatValue: (v) => `${Math.round(v)}`,
    formatDelta: (d) => `${d > 0 ? '+' : ''}${Math.round(d)}`,
  },
]

export function CopilotMessage({
  message,
  onApplyToLive,
  onDismissPlan,
}: CopilotMessageProps) {
  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-panel border border-line bg-mist px-4 py-2.5 text-sm leading-relaxed text-ink">
          {message.text}
        </div>
      </div>
    )
  }

  const res = message.response
  const hasPlan = Boolean(res?.plan && res.plan.changes.length > 0 && !message.planDismissed)
  const baseline = res?.result?.baseline_kpi
  const planKpi = res?.plan?.policies?.[0] ?? res?.result?.plan_kpi

  return (
    <div className="flex items-start gap-3 bg-paper">
      <div
        className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-control border border-line bg-paper"
        aria-hidden="true"
      >
        <Logo showWordmark={false} size="sm" />
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <p className="text-sm leading-relaxed text-ink">{res?.reply ?? message.text}</p>

        {hasPlan && res?.plan ? (
          <div className="space-y-3 rounded-panel border border-line bg-paper p-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-teal" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-ink">Plan</h3>
            </div>

            <ul className="space-y-1.5">
              {res.plan.changes.map((change, idx) => (
                <li key={idx} className="flex items-start gap-2 text-sm text-ink">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal" aria-hidden="true" />
                  <span>{change}</span>
                </li>
              ))}
            </ul>

            {baseline && planKpi ? (
              <div className="overflow-x-auto rounded-control border border-line">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-mist text-slate">
                      <th scope="col" className="px-3 py-2 font-medium">Metric</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Baseline</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Plan</th>
                      <th scope="col" className="px-3 py-2 text-right font-medium">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="tnum divide-y divide-line bg-paper">
                    {KPI_ROWS.map((row) => {
                      const baseVal = baseline[row.key]
                      const nextVal = planKpi[row.key]
                      const diff = Number((nextVal - baseVal).toFixed(2))
                      const improved = row.lowerIsBetter ? diff < 0 : diff > 0
                      const worsened = row.lowerIsBetter ? diff > 0 : diff < 0

                      return (
                        <tr key={row.key}>
                          <td className="px-3 py-2 font-medium text-ink">{row.label}</td>
                          <td className="px-3 py-2 text-right text-slate">
                            {row.formatValue(baseVal)}
                          </td>
                          <td className="px-3 py-2 text-right font-medium text-ink">
                            {row.formatValue(nextVal)}
                          </td>
                          <td
                            className={clsx(
                              'px-3 py-2 text-right font-medium',
                              improved ? 'text-teal' : worsened ? 'text-rose' : 'text-slate',
                            )}
                          >
                            {row.formatDelta(diff)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}

            {res.plan.policies && res.plan.policies.length > 0 ? (
              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-ink">Policies tested on the fork</h4>
                <div className="overflow-x-auto rounded-control border border-line">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-line bg-mist text-slate">
                        <th scope="col" className="px-3 py-2 font-medium">Policy</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">On time</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Avg</th>
                        <th scope="col" className="px-3 py-2 text-right font-medium">Cost</th>
                      </tr>
                    </thead>
                    <tbody className="tnum divide-y divide-line bg-paper">
                      {res.plan.policies.map((p) => (
                        <tr key={p.policy}>
                          <td className="px-3 py-2 font-medium text-ink">
                            {p.policy}
                            {p.policy === res.plan?.recommended ? (
                              <span className="ml-2 rounded-full bg-teal-soft px-2 py-0.5 text-[10px] font-medium text-teal">
                                recommended
                              </span>
                            ) : null}
                          </td>
                          <td className="px-3 py-2 text-right text-ink">{p.on_time_pct.toFixed(1)}%</td>
                          <td className="px-3 py-2 text-right text-slate">{p.avg_min.toFixed(1)} min</td>
                          <td className="px-3 py-2 text-right text-slate">₹{p.cost_per_order.toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button variant="primary" size="sm" onClick={() => res.plan && onApplyToLive(res.plan)}>
                Approve and open live view
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onDismissPlan(message.id)}
              >
                Dismiss
              </Button>
            </div>
          </div>
        ) : null}

        {message.planDismissed ? (
          <p className="text-xs text-faint">Plan dismissed.</p>
        ) : null}

        {res?.trace && res.trace.length > 0 ? (
          <p className="text-xs text-slate">
            Tools called: {res.trace.map((t) => t.tool).join(' → ')}
            {res.engine ? <span className="text-faint"> · narration: {res.engine}</span> : null}
          </p>
        ) : null}

        {res?.tokens ? (
          <p className="tnum text-xs text-slate">
            Fleet state sent as TOON: {res.tokens.toon} tokens instead of {res.tokens.json} as JSON (saved{' '}
            {res.tokens.saved_pct}%)
          </p>
        ) : null}
      </div>
    </div>
  )
}
