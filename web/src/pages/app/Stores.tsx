import { Store } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Stores() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Stores</h2>
        <p className="text-sm text-slate">
          Dark-store picker queues, stock alerts, waiting riders, and just-in-time handoffs.
        </p>
      </header>
      <EmptyState
        icon={<Store className="h-5 w-5" aria-hidden="true" />}
        title="Store telemetry ready"
        description="HSR Layout, Koramangala, and BTM dark store queues will appear here."
      />
    </div>
  )
}
