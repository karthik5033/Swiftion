import type { ReactNode } from 'react'
import { Inbox } from 'lucide-react'
import clsx from 'clsx'

export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description?: string
  action?: ReactNode
  className?: string
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={clsx(
        'flex flex-col items-start gap-3 rounded-panel border border-line bg-mist/60 p-8',
        className,
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-control border border-line bg-paper text-slate">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <div className="space-y-1">
        <h3 className="text-base font-medium tracking-[-0.01em] text-ink">{title}</h3>
        {description ? (
          <p className="max-w-lg text-sm leading-relaxed text-slate">{description}</p>
        ) : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  )
}
