import clsx from 'clsx'

export interface LogoProps {
  showWordmark?: boolean
  size?: 'sm' | 'md'
  dark?: boolean
  className?: string
}

export function Logo({ showWordmark = true, size = 'md', dark = false, className }: LogoProps) {
  const iconSize = size === 'sm' ? 22 : 26

  return (
    <span className={clsx('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <polygon
          points="11,2.5 18.5,6.8 18.5,15.4 11,19.7 3.5,15.4 3.5,6.8"
          stroke={dark ? undefined : '#1A1D21'}
          style={dark ? { stroke: 'rgb(var(--fg))' } : undefined}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <polygon
          points="17,8.3 24.5,12.6 24.5,21.2 17,25.5 9.5,21.2 9.5,12.6"
          stroke={dark ? undefined : '#0F6E68'}
          style={dark ? { stroke: 'rgb(var(--glow))' } : undefined}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark ? (
        <span
          className={clsx(
            'font-semibold tracking-tight',
            dark ? 'text-fg' : 'text-ink',
            size === 'sm' ? 'text-base' : 'text-lg',
          )}
        >
          RushLess
        </span>
      ) : null}
    </span>
  )
}
