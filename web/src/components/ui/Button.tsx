import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps, type To } from 'react-router-dom'
import clsx from 'clsx'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

interface BaseButtonProps {
  variant?: ButtonVariant
  size?: ButtonSize
  className?: string
  children?: ReactNode
}

type ButtonAsButton = BaseButtonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseButtonProps> & {
    to?: undefined
  }

type ButtonAsLink = BaseButtonProps &
  Omit<LinkProps, keyof BaseButtonProps> & {
    to: To
  }

export type ButtonProps = ButtonAsButton | ButtonAsLink

const variantClasses: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-paper border border-ink hover:bg-ink/90',
  secondary: 'bg-paper text-ink border border-line hover:bg-mist',
  ghost: 'bg-transparent text-slate border border-transparent hover:bg-mist hover:text-ink',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-5 text-sm gap-2',
}

function buttonClasses(
  variant: ButtonVariant,
  size: ButtonSize,
  className?: string,
): string {
  return clsx(
    'inline-flex items-center justify-center rounded-control font-medium transition-colors',
    'disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap select-none',
    variantClasses[variant],
    sizeClasses[size],
    className,
  )
}

export function Button(props: ButtonProps) {
  if (props.to !== undefined) {
    const {
      variant = 'primary',
      size = 'md',
      className,
      children,
      to,
      ...linkProps
    } = props
    return (
      <Link to={to} className={buttonClasses(variant, size, className)} {...linkProps}>
        {children}
      </Link>
    )
  }

  const {
    variant = 'primary',
    size = 'md',
    className,
    children,
    type = 'button',
    ...rest
  } = props
  const buttonProps: ButtonHTMLAttributes<HTMLButtonElement> = rest
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      {...buttonProps}
    >
      {children}
    </button>
  )
}
