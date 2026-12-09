import type { HTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'

export type BadgeTone = 'neutral' | 'teal' | 'amber' | 'rose'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  children?: ReactNode
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-mist text-slate border-line',
  teal: 'bg-teal-soft text-teal border-teal/20',
  amber: 'bg-amber/10 text-amber border-amber/20',
  rose: 'bg-rose/10 text-rose border-rose/20',
}

export function Badge({ tone = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5',
        toneClasses[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </span>
  )
}
