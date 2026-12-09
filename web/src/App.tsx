import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/shell/AppShell'
import { Skeleton, ToastProvider } from './components/ui'
import { useAuth } from './lib/auth'
import { Login } from './pages/Login'
import { NotFound } from './pages/NotFound'
import { Analytics } from './pages/app/Analytics'
import { Checkout } from './pages/app/Checkout'
import { Copilot } from './pages/app/Copilot'
import { Live } from './pages/app/Live'
import { Overview } from './pages/app/Overview'
import { Riders } from './pages/app/Riders'
import { Scenarios } from './pages/app/Scenarios'
import { Settings } from './pages/app/Settings'
import { Stores } from './pages/app/Stores'

const Landing = lazy(() => import('./pages/Landing'))

function LandingFallback() {
  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-6 py-24">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-6 w-96" />
      <Skeleton className="h-80 w-full rounded-panel" />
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
      <Routes>
        <Route
          path="/"
          element={
            <Suspense fallback={<LandingFallback />}>
              <Landing />
            </Suspense>
          }
        />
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
    </ToastProvider>
  )
}
