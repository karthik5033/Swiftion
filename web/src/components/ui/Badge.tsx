import type { HTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'

export type BadgeTone = 'neutral' | 'teal' | 'amber' | 'rose'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  children?: ReactNode
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'text-slate',
  teal: 'text-teal',
  amber: 'text-amber',
  rose: 'text-rose',
}
const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-faint',
  teal: 'bg-teal',
  amber: 'bg-amber',
  rose: 'bg-rose',
}

export function Badge({ tone = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium leading-5',
        toneClasses[tone],
        className,
      )}
      {...rest}
    >
      <span className={clsx('h-1.5 w-1.5 shrink-0 rounded-full', dotClasses[tone])} aria-hidden="true" />
      {children}
    </span>
  )
}
