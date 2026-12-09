import { Link } from 'react-router-dom'
import { Button, Logo } from '../components/ui'

export interface NotFoundProps {
  embedded?: boolean
}

export function NotFound({ embedded = false }: NotFoundProps) {
  const body = (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="tnum text-sm font-medium text-teal">404</p>
        <h1 className="text-4xl font-semibold tracking-[-0.03em] text-ink">
          Page not found
        </h1>
        <p className="max-w-md text-base leading-relaxed text-slate">
          This route does not exist or may have moved. Head back home or open the live control room.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" to="/app/live" className="min-h-[40px] lg:min-h-0">
          Open control room
        </Button>
        <Button variant="secondary" to="/" className="min-h-[40px] lg:min-h-0">
          Back to home
        </Button>
      </div>
    </div>
  )

  if (embedded) {
    return <div className="py-12">{body}</div>
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-paper px-4 py-6 text-ink sm:px-12 sm:py-8 lg:px-16">
      <header className="mx-auto w-full max-w-[1200px]">
        <Link to="/" aria-label="Swiftion landing page" className="inline-flex items-center">
          <Logo />
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[1200px] py-16">{body}</main>

      <footer className="mx-auto w-full max-w-[1200px] text-xs text-faint">
        Bengaluru South operations workspace
      </footer>
    </div>
  )
}
