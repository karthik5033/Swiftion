import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Button, Input, Logo, Select } from '../components/ui'
import { useAuth } from '../lib/auth'
import type { UserRole } from '../lib/types'

const ROLE_OPTIONS: Array<{ value: UserRole; label: string }> = [
  { value: 'Ops manager', label: 'Ops manager' },
  { value: 'Store lead', label: 'Store lead' },
  { value: 'Analyst', label: 'Analyst' },
]

export function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<UserRole>('Ops manager')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) {
    return <Navigate to="/app" replace />
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmedName = name.trim()
    const trimmedEmail = email.trim()

    if (!trimmedName || !trimmedEmail) {
      setError('Enter your name and work email to continue.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      await login({ name: trimmedName, email: trimmedEmail, role })
      navigate('/app', { replace: true })
    } catch {
      setError('Unable to sign in right now. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-paper text-ink lg:grid-cols-2">
      <div className="flex flex-col justify-between px-4 py-6 sm:px-12 sm:py-8 lg:px-16">
        <div>
          <Logo />
        </div>

        <div className="mx-auto w-full max-w-sm py-12">
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-ink">
            Sign in to Swiftion
          </h1>
          <p className="mt-2 text-sm text-slate">
            Access the Bengaluru South operations workspace.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-4" noValidate>
            <Input
              label="Name"
              placeholder="Meera Nair"
              value={name}
              onChange={(event) => setName(event.target.value)}
              autoComplete="name"
              required
              className="h-10 lg:h-9"
            />
            <Input
              label="Work email"
              type="email"
              placeholder="meera@swiftion.local"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              className="h-10 lg:h-9"
            />
            <Select
              label="Role"
              value={role}
              onChange={(event) => setRole(event.target.value as UserRole)}
              options={ROLE_OPTIONS}
              className="h-10 lg:h-9"
            />

            {error ? <p className="text-xs text-rose">{error}</p> : null}

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? 'Signing in...' : 'Continue'}
              </Button>
            </div>
            <p className="text-xs text-faint">No password needed in this demo.</p>
          </form>
        </div>

        <p className="text-xs text-faint">
          HSR Layout, Koramangala, and BTM simulation workspace
        </p>
      </div>

      <aside className="hidden flex-col justify-between border-l border-line bg-mist p-12 lg:flex lg:p-16">
        <div className="flex flex-1 flex-col justify-center">
          <div className="max-w-md space-y-6">
            <blockquote className="text-xl font-medium leading-relaxed tracking-[-0.01em] text-ink">
              “Honest ETA windows and demand-aware rider positioning cut our Koramangala late
              deliveries before the dinner rush even starts.”
            </blockquote>
            <div className="text-sm text-slate">
              <p className="font-medium text-ink">Kavya Deshmukh</p>
              <p>South Zone Operations Lead</p>
            </div>
          </div>
        </div>

        <div className="grid max-w-md grid-cols-3 gap-6 border-t border-line pt-8">
          <div>
            <p className="tnum text-2xl font-semibold tracking-tight text-ink">11.4 min</p>
            <p className="mt-1 text-xs text-slate">Median delivery</p>
          </div>
          <div>
            <p className="tnum text-2xl font-semibold tracking-tight text-teal">96.2%</p>
            <p className="mt-1 text-xs text-slate">On-time window</p>
          </div>
          <div>
            <p className="tnum text-2xl font-semibold tracking-tight text-ink">3</p>
            <p className="mt-1 text-xs text-slate">Dark stores</p>
          </div>
        </div>
      </aside>
    </div>
  )
}
