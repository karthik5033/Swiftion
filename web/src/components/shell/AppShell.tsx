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
import { Input, Logo, Select, useToast } from '../ui'

interface NavItem {
  to: string
  label: string
  title: string
  icon: LucideIcon
  end?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Operate',
    items: [
      { to: '/app', label: 'Overview', title: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/app/live', label: 'Live control room', title: 'Live control room', icon: Radio },
      { to: '/app/copilot', label: 'Copilot', title: 'Copilot', icon: Sparkles },
    ],
  },
  {
    label: 'Analyse',
    items: [
      { to: '/app/scenarios', label: 'Scenarios', title: 'Scenarios & judge mode', icon: FlaskConical },
      { to: '/app/analytics', label: 'Analytics', title: 'Analytics', icon: BarChart3 },
      { to: '/app/riders', label: 'Riders', title: 'Riders', icon: Bike },
      { to: '/app/stores', label: 'Stores', title: 'Stores', icon: Store },
    ],
  },
  {
    label: 'Customer',
    items: [
      { to: '/app/checkout', label: 'Checkout demo', title: 'Checkout demo', icon: ShoppingBag },
    ],
  },
]

const SETTINGS_ITEM: NavItem = {
  to: '/app/settings',
  label: 'Settings',
  title: 'Settings',
  icon: Settings,
}

const ALL_NAV_ITEMS: NavItem[] = [
  ...NAV_GROUPS.flatMap((group) => group.items),
  SETTINGS_ITEM,
]

const FALLBACK_SCENARIOS: ScenarioItem[] = [
  {
    id: 'normal_weekday',
    name: 'Normal weekday',
    description: 'A regular evening peak across HSR, Koramangala and BTM.',
    tags: ['baseline'],
  },
  {
    id: 'monsoon_evening',
    name: 'Monsoon evening',
    description: 'Heavy rain from 6 to 8 pm with flood spots active.',
    tags: ['weather'],
  },
  {
    id: 'rider_shortage',
    name: 'Rider shortage',
    description: 'A quarter of riders are absent for the whole evening.',
    tags: ['supply'],
  },
  {
    id: 'stockout_store2',
    name: 'Stock-out at Koramangala',
    description: 'Milk, bread and eggs run out at the Koramangala store at 6 pm.',
    tags: ['inventory'],
  },
  {
    id: 'match_night',
    name: 'Match night',
    description: 'Orders jump 70% from 7 pm when the match starts.',
    tags: ['demand'],
  },
  {
    id: 'gated_peak',
    name: 'Gated high-rise peak',
    description: '70% of orders go to gated apartment towers.',
    tags: ['last-100m'],
  },
  {
    id: 'combined_chaos',
    name: 'Combined chaos',
    description: 'Monsoon, rider shortage, a stock-out and a match surge at once.',
    tags: ['stress'],
  },
]

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

function formatScenarioFallback(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ')
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'SW'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function getFocusableElements(container: HTMLElement | null): HTMLElement[] {
  if (!container) return []
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.getClientRects().length > 0,
  )
}

export function AppShell() {
  const { user, logout } = useAuth()
  const { scenario, seed, setScenario, setSeed } = useSim()
  const { toast } = useToast()
  const location = useLocation()
  const navigate = useNavigate()

  const [scenarios, setScenarios] = useState<ScenarioItem[]>(FALLBACK_SCENARIOS)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const mobileAsideRef = useRef<HTMLElement | null>(null)
  const previousSidebarFocusRef = useRef<HTMLElement | null>(null)

  const scenariosRef = useRef(scenarios)
  useEffect(() => {
    scenariosRef.current = scenarios
  }, [scenarios])
  const prevScenarioRef = useRef(scenario)
  const prevSeedRef = useRef(seed)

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
    if (prevScenarioRef.current === scenario) return
    prevScenarioRef.current = scenario
    const label =
      scenariosRef.current.find((item) => item.id === scenario)?.name ??
      formatScenarioFallback(scenario)
    toast({
      title: 'Scenario changed',
      description: label,
      tone: 'neutral',
    })
  }, [scenario, toast])

  useEffect(() => {
    if (prevSeedRef.current === seed) return
    const timer = window.setTimeout(() => {
      prevSeedRef.current = seed
      toast({
        title: 'Seed updated',
        description: `Seed ${seed}`,
        tone: 'neutral',
      })
    }, 400)
    return () => window.clearTimeout(timer)
  }, [seed, toast])

  useEffect(() => {
    setSidebarOpen(false)
    setMenuOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('mousedown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('mousedown', onPointerDown)
    }
  }, [menuOpen])

  useEffect(() => {
    if (!sidebarOpen) return
    previousSidebarFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null

    const focusTimer = window.requestAnimationFrame(() => {
      const focusables = getFocusableElements(mobileAsideRef.current)
      if (focusables.length > 0) {
        focusables[0].focus()
      } else {
        mobileAsideRef.current?.focus()
      }
    })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const aside = mobileAsideRef.current
      if (!aside) return
      const focusables = getFocusableElements(aside)
      if (focusables.length === 0) {
        event.preventDefault()
        aside.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || !aside.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !aside.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.cancelAnimationFrame(focusTimer)
      window.removeEventListener('keydown', onKeyDown)
      const prev = previousSidebarFocusRef.current
      previousSidebarFocusRef.current = null
      if (prev && prev.isConnected) {
        prev.focus()
      }
    }
  }, [sidebarOpen])

  const isFullBleed = location.pathname === '/app/live'

  const activeItem = ALL_NAV_ITEMS.find((item) =>
    item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
  )
  const pageTitle = activeItem?.title ?? 'Page not found'

  const activeScenarioName =
    scenarios.find((item) => item.id === scenario)?.name ?? formatScenarioFallback(scenario)

  const scenarioOptions = scenarios.map((item) => ({
    value: item.id,
    label: item.name,
  }))
  if (!scenarioOptions.some((opt) => opt.value === scenario)) {
    scenarioOptions.unshift({ value: scenario, label: activeScenarioName })
  }

  const handleSignOut = () => {
    setMenuOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  const renderNavLink = (item: NavItem) => {
    const Icon = item.icon
    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.end}
            className={({ isActive }) =>
          clsx(
            'relative flex min-h-[40px] items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors',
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
          className="inline-flex h-10 w-10 items-center justify-center rounded-control text-slate hover:bg-mist hover:text-ink lg:hidden"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Primary navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 pb-0.5 text-xs font-medium text-faint">{group.label}</p>
            <div className="space-y-1">{group.items.map(renderNavLink)}</div>
          </div>
        ))}
      </nav>
      <div className="border-t border-line px-3 py-2.5">
        {renderNavLink(SETTINGS_ITEM)}
      </div>
      <div className="border-t border-line px-5 py-3 text-xs text-faint">
        Bengaluru South zone
      </div>
    </div>
  )

  return (
    <div
      className={clsx(
        'flex bg-paper text-ink',
        isFullBleed ? 'h-[100dvh] overflow-hidden' : 'min-h-screen',
      )}
    >
      <aside className="hidden w-[248px] shrink-0 border-r border-line lg:block">
        <div className="sticky top-0 h-screen">{sidebarNav}</div>
      </aside>

      {sidebarOpen ? (
        <div
          id="mobile-nav-drawer"
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div
            className="fixed inset-0 bg-ink/20"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside
            ref={mobileAsideRef}
            tabIndex={-1}
            className="relative z-10 h-full w-[248px] max-w-[85vw] border-r border-line bg-paper shadow-soft"
          >
            {sidebarNav}
          </aside>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line bg-paper/95 px-4 py-2.5 backdrop-blur-sm sm:h-16 sm:flex-nowrap sm:gap-4 sm:px-8 sm:py-0">
          <div className="order-1 flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              aria-controls="mobile-nav-drawer"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-line text-slate hover:bg-mist hover:text-ink lg:hidden"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold leading-tight tracking-tight text-ink sm:text-lg">
                {pageTitle}
              </h1>
              <div className="mt-0.5">
                <span className="tnum inline-flex max-w-full items-center truncate rounded-full border border-line bg-mist px-2 py-0.5 text-[11px] font-medium leading-none text-slate">
                  Scenario: {activeScenarioName} · seed {seed}
                </span>
              </div>
            </div>
          </div>

          <div className="order-3 flex w-full items-center gap-2.5 sm:order-2 sm:w-auto sm:gap-3">
            <Select
              aria-label="Scenario"
              value={scenario}
              onChange={(event) => setScenario(event.target.value)}
              options={scenarioOptions}
              wrapperClassName="min-w-0 flex-1 sm:w-48 sm:flex-none"
              className="h-10 lg:h-9"
            />
            <div className="flex shrink-0 items-center gap-1.5">
              <label
                htmlFor="global-seed-input"
                className="text-xs font-medium text-slate"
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
                className="tnum h-10 w-20 lg:h-9"
              />
            </div>
          </div>

          <div className="relative order-2 shrink-0 sm:order-3" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Account menu"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="tnum inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-mist text-xs font-semibold text-ink transition-colors hover:border-faint"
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
                  className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-sm text-ink hover:bg-mist"
                >
                  <Settings className="h-4 w-4 text-slate" aria-hidden="true" />
                  <span>Settings</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  className="flex min-h-[40px] w-full items-center gap-2 rounded-control px-2.5 py-2 text-left text-sm text-rose hover:bg-rose/10"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>Sign out</span>
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main className={isFullBleed ? 'relative flex min-h-0 flex-1 flex-col' : 'min-w-0 flex-1'}>
          {isFullBleed ? (
            <div className="relative min-h-0 w-full flex-1">
              <Outlet />
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:p-8">
              <Outlet />
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
