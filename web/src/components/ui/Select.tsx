import { useId, type ReactNode, type SelectHTMLAttributes } from 'react'
import { ChevronDown } from 'lucide-react'
import clsx from 'clsx'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  hint?: string
  error?: string
  dark?: boolean
  options?: SelectOption[]
  wrapperClassName?: string
  children?: ReactNode
}

export function Select({
  label,
  hint,
  error,
  dark = false,
  options,
  id,
  className,
  wrapperClassName,
  children,
  ...rest
}: SelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className={clsx('flex flex-col gap-1.5', wrapperClassName)}>
      {label ? (
        <label
          htmlFor={selectId}
          className={clsx('text-sm font-medium', dark ? 'text-fg/90' : 'text-ink')}
        >
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          className={clsx(
            'h-9 w-full appearance-none rounded-control border pl-3 pr-8 text-sm transition-colors',
            dark
              ? clsx(
                  'bg-fg/5 text-fg disabled:bg-fg/5 disabled:text-haze/40 [&_option]:bg-night-2 [&_option]:text-fg',
                  error
                    ? 'border-rose'
                    : 'border-edge hover:border-fg/20 focus:border-glow focus:outline-none focus:ring-2 focus:ring-glow/40',
                )
              : clsx(
                  'bg-paper text-ink disabled:bg-mist disabled:text-faint',
                  error ? 'border-rose' : 'border-line hover:border-faint focus:border-teal',
                ),
            className,
          )}
          {...rest}
        >
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : null}
          {children}
        </select>
        <ChevronDown
          className={clsx(
            'pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2',
            dark ? 'text-haze' : 'text-slate',
          )}
          aria-hidden="true"
        />
      </div>
      {error ? (
        <p className="text-xs text-rose">{error}</p>
      ) : hint ? (
        <p className={clsx('text-xs', dark ? 'text-haze' : 'text-slate')}>{hint}</p>
      ) : null}
    </div>
  )
}
