import { BarChart3 } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Analytics() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Analytics</h2>
        <p className="text-sm text-slate">
          Lever ablation waterfall, delivery-time distribution, fairness Gini, and ETA coverage.
        </p>
      </header>
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
        title="Analytics workspace ready"
        description="Ablation breakdowns and ETA calibration charts will render here."
      />
    </div>
  )
}
