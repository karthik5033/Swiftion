import { useNavigate } from 'react-router-dom'
import { Settings as SettingsIcon } from 'lucide-react'
import { Badge, Button, Card, EmptyState } from '../../components/ui'
import { useAuth } from '../../lib/auth'

export function Settings() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleSignOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Settings</h2>
        <p className="text-sm text-slate">
          Manage your active operator session and workspace preferences.
        </p>
      </header>

      <Card className="max-w-xl">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-semibold text-ink">
                {user?.name ?? 'Demo operator'}
              </h3>
              {user?.role ? <Badge tone="teal">{user.role}</Badge> : null}
            </div>
            <p className="break-all text-sm text-slate">{user?.email ?? 'No email set'}</p>
          </div>
          <Button variant="secondary" onClick={handleSignOut} className="min-h-[40px] self-start sm:self-auto lg:min-h-0">
            Sign out
          </Button>
        </div>
      </Card>

      <EmptyState
        icon={<SettingsIcon className="h-5 w-5" aria-hidden="true" />}
        title="Workspace preferences"
        description="Scenario and seed selections persist locally across sessions."
      />
    </div>
  )
}
