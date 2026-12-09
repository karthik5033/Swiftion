import { Bike } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Riders() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Riders</h2>
        <p className="text-sm text-slate">
          Fleet status, fatigue safety caps, workload fairness, and recent dispatch decisions.
        </p>
      </header>
      <EmptyState
        icon={<Bike className="h-5 w-5" aria-hidden="true" />}
        title="Rider roster ready"
        description="Rider utilization, fatigue indicators, and shift logs will appear here."
      />
    </div>
  )
}
