import { FlaskConical } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Scenarios() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">
          Scenarios & judge mode
        </h2>
        <p className="text-sm text-slate">
          Evaluate deterministic multi-seed runs across weekday, peak, and monsoon stress tests.
        </p>
      </header>
      <EmptyState
        icon={<FlaskConical className="h-5 w-5" aria-hidden="true" />}
        title="No judge batch run yet"
        description="Select a scenario and seed count to benchmark Swiftion against the baseline."
      />
    </div>
  )
}
