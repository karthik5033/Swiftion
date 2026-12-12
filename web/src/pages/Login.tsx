import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { LoginPreviewPanel } from '../components/login/LoginPreviewPanel'
import { ThemeToggle } from '../components/landing/ThemeToggle'
import { Button, Input, Logo, Select } from '../components/ui'
import { useAuth } from '../lib/auth'
import type { LoginRequest, UserRole } from '../lib/types'

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'Ops manager', label: 'Ops manager' },
  { value: 'Store lead', label: 'Store lead' },
  { value: 'Analyst', label: 'Analyst' },
]

const DEMO_OPERATOR: LoginRequest = {
  name: 'Demo operator',
  email: 'demo@rushless.local',
  role: 'Ops manager',
}

export function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<UserRole>('Ops manager')
  const [nameError, setNameError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submittingMode, setSubmittingMode] = useState<'form' | 'demo' | null>(null)

  if (user) {
    return <Navigate to="/app" replace />
  }

  const performSignIn = async (payload: LoginRequest, mode: 'form' | 'demo') => {
    setSubmitError('')
    setSubmittingMode(mode)
    try {
      await login(payload)
      navigate('/app', { replace: true })
    } catch {
      setSubmitError('Unable to sign in right now. Please try again.')
    } finally {
      setSubmittingMode(null)
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()

    const nextNameError = trimmedName ? '' : 'Enter your name.'
    const nextEmailError = !trimmedEmail
      ? 'Enter your work email.'
      : !trimmedEmail.includes('@')
        ? 'Email must contain @.'
        : ''

    setNameError(nextNameError)
    setEmailError(nextEmailError)
    if (nextNameError || nextEmailError) {
      return
    }

    await performSignIn({ name: trimmedName, email: trimmedEmail, role }, 'form')
  }

  const handleDemoSignIn = async () => {
    setNameError('')
    setEmailError('')
    await performSignIn(DEMO_OPERATOR, 'demo')
  }

  const isBusy = submittingMode !== null

  return (
    <div className="grid min-h-screen bg-night text-fg lg:grid-cols-2 selection:bg-glow/25 selection:text-glow-2">
      <div className="flex flex-col justify-between px-4 py-6 sm:px-12 sm:py-8 lg:px-16">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="RushLess home"
            className="inline-flex w-fit rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-glow"
          >
            <Logo dark />
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto w-full max-w-sm py-12">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-gradient">
            Sign in to RushLess
          </h1>
          <p className="mt-2 text-sm text-haze">
            Access the Bengaluru South operations workspace.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
            <Input
              dark
              label="Name"
              placeholder="Meera Nair"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
                if (nameError) setNameError('')
                if (submitError) setSubmitError('')
              }}
              error={nameError || undefined}
              autoComplete="name"
              required
              className="h-10 lg:h-9"
            />
            <Input
              dark
              label="Work email"
              type="email"
              placeholder="meera@rushless.local"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value)
                if (emailError) setEmailError('')
                if (submitError) setSubmitError('')
              }}
              error={emailError || undefined}
              autoComplete="email"
              required
              className="h-10 lg:h-9"
            />
            <Select
              dark
              label="Role"
              value={role}
              onChange={(event) => setRole(event.target.value as UserRole)}
              options={ROLE_OPTIONS}
              className="h-10 lg:h-9"
            />

            {submitError ? <p className="text-xs text-rose">{submitError}</p> : null}

            <div className="space-y-2.5 pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={isBusy}
                className="w-full rounded-full !bg-fg !text-night !border-fg hover:!bg-fg/90 focus-visible:ring-2 focus-visible:ring-glow"
              >
                {submittingMode === 'form' ? 'Signing in...' : 'Continue'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                disabled={isBusy}
                onClick={handleDemoSignIn}
                className="w-full rounded-full !bg-fg/5 !text-fg !border-edge hover:!bg-fg/10 focus-visible:ring-2 focus-visible:ring-glow"
              >
                {submittingMode === 'demo'
                  ? 'Signing in...'
                  : 'Continue as demo operator'}
              </Button>
            </div>
            <p className="text-xs text-haze/75">No password needed in this demo.</p>
          </form>
        </div>

        <p className="text-xs text-haze/75">
          HSR Layout, Koramangala, and BTM simulation workspace
        </p>
      </div>

      <LoginPreviewPanel />
    </div>
  )
}
