import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bike,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Settings,
  ShoppingBag,
  Sparkles,
  Store,
  X,
  type LucideIcon,
} from 'lucide-react'
import clsx from 'clsx'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { useSim } from '../../lib/sim-context'
import type { ScenarioItem } from '../../lib/types'
import { Input, Logo, Select } from '../ui'

interface NavItem {
  to: string
  label: string
  title: string
  icon: LucideIcon
  end?: boolean
}

const NAV_ITEMS: NavItem[] = [
  { to: '/app', label: 'Overview', title: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/live', label: 'Live control room', title: 'Live control room', icon: Radio },
  { to: '/app/scenarios', label: 'Scenarios', title: 'Scenarios & judge mode', icon: FlaskConical },
  { to: '/app/analytics', label: 'Analytics', title: 'Analytics', icon: BarChart3 },
  { to: '/app/riders', label: 'Riders', title: 'Riders', icon: Bike },
  { to: '/app/stores', label: 'Stores', title: 'Stores', icon: Store },
  { to: '/app/copilot', label: 'Copilot', title: 'Copilot', icon: Sparkles },
  { to: '/app/checkout', label: 'Checkout demo', title: 'Checkout demo', icon: ShoppingBag },
  { to: '/app/settings', label: 'Settings', title: 'Settings', icon: Settings },
]

const FALLBACK_SCENARIOS: ScenarioItem[] = [
  {
    id: 'normal_weekday',
    name: 'Normal weekday',
    description: 'Baseline demand across HSR Layout, Koramangala, and BTM.',
    tags: ['weekday'],
  },
  {
    id: 'evening_peak',
    name: 'Evening peak',
    description: 'High-volume evening grocery surge.',
    tags: ['peak'],
  },
  {
    id: 'monsoon_rush',
    name: 'Monsoon rush',
    description: 'Heavy rain with flooded road segments.',
    tags: ['monsoon'],
  },
  {
    id: 'store_outage',
    name: 'Store outage',
    description: 'Reduced picker capacity at a dark store.',
    tags: ['chaos'],
  },
]

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'SW'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AppShell() {
  const { user, logout } = useAuth()
  const { scenario, seed, setScenario, setSeed } = useSim()
  const location = useLocation()
  const navigate = useNavigate()

  const [scenarios, setScenarios] = useState<ScenarioItem[]>(FALLBACK_SCENARIOS)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    api
      .scenarios()
      .then((items) => {
        if (active && Array.isArray(items) && items.length > 0) {
          setScenarios(items)
        }
      })
      .catch(() => {
        // Keep fallback scenarios when backend is offline
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setSidebarOpen(false)
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen && !sidebarOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        setSidebarOpen(false)
      }
    }
    const onPointerDown = (event: MouseEvent) => {
      if (menuOpen && menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [menuOpen, sidebarOpen])

  const isFullBleed = location.pathname === '/app/live'

  const activeItem =
    NAV_ITEMS.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
    ) ?? NAV_ITEMS[0]

  const scenarioOptions = scenarios.map((item) => ({
    value: item.id,
    label: item.name,
  }))
  if (!scenarioOptions.some((opt) => opt.value === scenario)) {
    scenarioOptions.unshift({ value: scenario, label: scenario })
  }

  const handleSignOut = () => {
    setMenuOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  const sidebarNav = (
    <div className="flex h-full flex-col bg-paper">
      <div className="flex h-16 items-center justify-between border-b border-line px-5">
        <NavLink to="/" aria-label="Swiftion landing page" className="inline-flex items-center">
          <Logo size="sm" />
        </NavLink>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
          className="inline-flex h-8 w-8 items-center justify-center rounded-control text-slate hover:bg-mist hover:text-ink lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                clsx(
                  'relative flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-mist text-ink'
                    : 'text-slate hover:bg-mist/60 hover:text-ink',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive ? (
                    <span
                      className="absolute bottom-1.5 left-0 top-1.5 w-[2px] rounded-full bg-teal"
                      aria-hidden="true"
                    />
                  ) : null}
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </nav>
      <div className="border-t border-line px-5 py-3 text-xs text-faint">
        Bengaluru South zone
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <aside className="hidden w-[248px] shrink-0 border-r border-line lg:block">
        <div className="sticky top-0 h-screen">{sidebarNav}</div>
      </aside>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/20"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-[248px] border-r border-line bg-paper shadow-soft">
            {sidebarNav}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-paper/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-line text-slate hover:bg-mist hover:text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <h1 className="truncate text-base font-semibold tracking-tight text-ink sm:text-lg">
              {activeItem.title}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Select
              aria-label="Scenario"
              value={scenario}
              onChange={(event) => setScenario(event.target.value)}
              options={scenarioOptions}
              wrapperClassName="w-36 sm:w-48"
            />
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="global-seed-input"
                className="hidden text-xs font-medium text-slate sm:inline"
              >
                Seed
              </label>
              <Input
                id="global-seed-input"
                type="number"
                min={1}
                max={9999}
                aria-label="Simulation seed"
                value={seed}
                onChange={(event) => {
                  const parsed = Number.parseInt(event.target.value, 10)
                  if (Number.isFinite(parsed) && parsed > 0) {
                    setSeed(parsed)
                  }
                }}
                className="tnum w-16 sm:w-20"
              />
            </div>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="tnum inline-flex h-9 w-9 items-center justify-center rounded-full border border-line bg-mist text-xs font-semibold text-ink transition-colors hover:border-faint"
              >
                {getInitials(user?.name ?? 'Swiftion')}
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-48 rounded-panel border border-line bg-paper p-1.5 shadow-soft"
                >
                  {user ? (
                    <div className="border-b border-line px-2.5 py-2">
                      <p className="truncate text-sm font-medium text-ink">{user.name}</p>
                      <p className="truncate text-xs text-slate">{user.role}</p>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false)
                      navigate('/app/settings')
                    }}
                    className="mt-1 flex w-full items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-sm text-ink hover:bg-mist"
                  >
                    <Settings className="h-4 w-4 text-slate" aria-hidden="true" />
                    <span>Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-2 rounded-control px-2.5 py-1.5 text-left text-sm text-rose hover:bg-rose/10"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <main className={isFullBleed ? 'relative min-h-0 flex-1' : 'flex-1'}>
          {isFullBleed ? (
            <div className="h-[calc(100vh-4rem)] w-full">
              <Outlet />
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[1400px] p-8">
              <Outlet />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
