import { Radio } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Live() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">
          Live control room
        </h2>
        <p className="text-sm text-slate">
          Real-time dispatch map with Swiftion riders, baseline ghost fleet, and chaos triggers.
        </p>
      </header>
      <EmptyState
        icon={<Radio className="h-5 w-5" aria-hidden="true" />}
        title="Live stream standby"
        description="Connect to the simulation stream to inspect riders, orders, and dispatch reasons."
      />
    </div>
  )
}
