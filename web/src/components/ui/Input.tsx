import { useId, type InputHTMLAttributes } from 'react'
import clsx from 'clsx'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
  wrapperClassName?: string
}

export function Input({
  label,
  hint,
  error,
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
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={clsx(
          'h-9 w-full rounded-control border bg-paper px-3 text-sm text-ink transition-colors',
          'placeholder:text-faint disabled:bg-mist disabled:text-faint',
          error ? 'border-rose' : 'border-line hover:border-faint focus:border-teal',
          className,
        )}
        {...rest}
      />
      {error ? (
        <p className="text-xs text-rose">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate">{hint}</p>
      ) : null}
    </div>
  )
}
