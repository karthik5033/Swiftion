import type { HTMLAttributes, ReactNode } from 'react'
import clsx from 'clsx'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padding?: 'none' | 'sm' | 'md' | 'lg'
  tone?: 'paper' | 'mist'
  children?: ReactNode
}

const paddingClasses = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
}

export function Card({
  padding = 'md',
  tone = 'paper',
  className,
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={clsx(
        'rounded-panel border border-line',
        tone === 'mist' ? 'bg-mist' : 'bg-paper',
        paddingClasses[padding],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
