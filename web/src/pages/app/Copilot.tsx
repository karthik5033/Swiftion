import { Sparkles } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Copilot() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Copilot</h2>
        <p className="text-sm text-slate">
          Ask operational questions and simulate recommended policy plans with TOON token telemetry.
        </p>
      </header>
      <EmptyState
        icon={<Sparkles className="h-5 w-5" aria-hidden="true" />}
        title="Operations copilot ready"
        description="Start a prompt to generate an intervention plan and compare before/after KPIs."
      />
    </div>
  )
}
