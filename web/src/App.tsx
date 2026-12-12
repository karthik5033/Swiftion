import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/shell/AppShell'
import { ToastProvider } from './components/ui'
import { useAuth } from './lib/auth'

const Landing = lazy(() => import('./pages/Landing'))
const Architecture = lazy(() =>
  import('./pages/Architecture').then((m) => ({ default: m.Architecture })),
)
const Simulation = lazy(() =>
  import('./pages/Simulation').then((m) => ({ default: m.Simulation })),
)
const Docs = lazy(() => import('./pages/Docs').then((m) => ({ default: m.Docs })))
const GitHub = lazy(() => import('./pages/GitHub').then((m) => ({ default: m.GitHub })))
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })))
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })))
const Analytics = lazy(() =>
  import('./pages/app/Analytics').then((m) => ({ default: m.Analytics })),
)
const Checkout = lazy(() =>
  import('./pages/app/Checkout').then((m) => ({ default: m.Checkout })),
)
const Copilot = lazy(() => import('./pages/app/Copilot').then((m) => ({ default: m.Copilot })))
const Live = lazy(() => import('./pages/app/Live').then((m) => ({ default: m.Live })))
const Overview = lazy(() =>
  import('./pages/app/Overview').then((m) => ({ default: m.Overview })),
)
const Riders = lazy(() => import('./pages/app/Riders').then((m) => ({ default: m.Riders })))
const Scenarios = lazy(() =>
  import('./pages/app/Scenarios').then((m) => ({ default: m.Scenarios })),
)
const Settings = lazy(() =>
  import('./pages/app/Settings').then((m) => ({ default: m.Settings })),
)
const Stores = lazy(() => import('./pages/app/Stores').then((m) => ({ default: m.Stores })))

function PageFallback() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-paper"
      role="status"
      aria-label="Loading"
    >
      <div className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-teal" />
    </div>
  )
}

function GuardedAppShell() {
  const { user } = useAuth()
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <AppShell />
}

export default function App() {
  return (
    <ToastProvider>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/architecture" element={<Architecture />} />
          <Route path="/simulation" element={<Simulation />} />
          <Route path="/docs" element={<Docs />} />
          <Route path="/github" element={<GitHub />} />
          <Route path="/login" element={<Login />} />
          <Route path="/app" element={<GuardedAppShell />}>
            <Route index element={<Overview />} />
            <Route path="live" element={<Live />} />
            <Route path="scenarios" element={<Scenarios />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="riders" element={<Riders />} />
            <Route path="stores" element={<Stores />} />
            <Route path="copilot" element={<Copilot />} />
            <Route path="checkout" element={<Checkout />} />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound embedded />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </ToastProvider>
  )
}
