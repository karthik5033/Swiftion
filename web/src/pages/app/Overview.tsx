import { LayoutDashboard } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Overview() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Overview</h2>
        <p className="text-sm text-slate">
          Compare baseline and Swiftion fleet KPIs across the selected scenario and seed.
        </p>
      </header>
      <EmptyState
        icon={<LayoutDashboard className="h-5 w-5" aria-hidden="true" />}
        title="Simulation overview ready"
        description="Baseline vs. Swiftion KPI cards and delivery timelines will appear here."
      />
    </div>
  )
}
