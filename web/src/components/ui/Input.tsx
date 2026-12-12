import { useId, type InputHTMLAttributes } from 'react'
import clsx from 'clsx'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  dark?: boolean
  wrapperClassName?: string
}

export function Input({
  label,
  hint,
  error,
  dark = false,
  id,
  className,
  wrapperClassName,
  ...rest
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className={clsx('flex flex-col gap-1.5', wrapperClassName)}>
      {label ? (
        <label
          htmlFor={inputId}
          className={clsx('text-sm font-medium', dark ? 'text-fg/90' : 'text-ink')}
        >
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={clsx(
          'h-9 w-full rounded-control border px-3 text-sm transition-colors',
          dark
            ? clsx(
                'bg-fg/5 text-fg placeholder:text-haze/60 disabled:bg-fg/5 disabled:text-haze/40',
                error
                  ? 'border-rose'
                  : 'border-edge hover:border-fg/20 focus:border-glow focus:outline-none focus:ring-2 focus:ring-glow/40',
              )
            : clsx(
                'bg-paper text-ink placeholder:text-faint disabled:bg-mist disabled:text-faint',
                error ? 'border-rose' : 'border-line hover:border-faint focus:border-teal',
              ),
          className,
        )}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-rose">{error}</p>
      ) : hint ? (
        <p className={clsx('text-xs', dark ? 'text-haze' : 'text-slate')}>{hint}</p>
      ) : null}
    </div>
  )
}
