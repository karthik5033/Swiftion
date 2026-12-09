import { ShoppingBag } from 'lucide-react'
import { EmptyState } from '../../components/ui'

export function Checkout() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Checkout demo</h2>
        <p className="text-sm text-slate">
          Interactive customer checkout showing honest ETA windows and Gate-Meet narrowing.
        </p>
      </header>
      <EmptyState
        icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />}
        title="Checkout preview ready"
        description="Configure a basket and drop pin to inspect live ETA quotes and Gate-Meet savings."
      />
    </div>
  )
}
