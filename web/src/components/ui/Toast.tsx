import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { X } from 'lucide-react'
import clsx from 'clsx'

export type ToastTone = 'neutral' | 'teal' | 'amber' | 'rose'

export interface ToastInput {
  title: string
  description?: string
  tone?: ToastTone
}

interface ToastItem extends ToastInput {
  id: string
  tone: ToastTone
}

interface ToastContextValue {
  toast: (input: string | ToastInput) => void
  dismiss: (id: string) => void
}

const AUTO_DISMISS_MS = 3500
const MAX_TOASTS = 4

const ToastContext = createContext<ToastContextValue | null>(null)

const toneDotClasses: Record<ToastTone, string> = {
  neutral: 'bg-slate',
  teal: 'bg-teal',
  amber: 'bg-amber',
  rose: 'bg-rose',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const timersRef = useRef<Map<string, number>>(new Map())

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer !== undefined) {
      window.clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setItems((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const toast = useCallback(
    (input: string | ToastInput) => {
      const normalized: ToastInput =
        typeof input === 'string' ? { title: input } : input
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      const entry: ToastItem = {
        id,
        title: normalized.title,
        description: normalized.description,
        tone: normalized.tone ?? 'neutral',
      }

      setItems((prev) => {
        const next = [...prev, entry]
        if (next.length > MAX_TOASTS) {
          const evicted = next.slice(0, next.length - MAX_TOASTS)
          for (const old of evicted) {
            const oldTimer = timersRef.current.get(old.id)
            if (oldTimer !== undefined) {
              window.clearTimeout(oldTimer)
              timersRef.current.delete(old.id)
            }
          }
          return next.slice(-MAX_TOASTS)
        }
        return next
      })

      const timer = window.setTimeout(() => {
        timersRef.current.delete(id)
        setItems((prev) => prev.filter((item) => item.id !== id))
      }, AUTO_DISMISS_MS)
      timersRef.current.set(id, timer)
    },
    [],
  )

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      for (const timer of timers.values()) {
        window.clearTimeout(timer)
      }
      timers.clear()
    }
  }, [])

  return (
    <ToastContext.Provider value={{ toast, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto flex items-start justify-between gap-3 rounded-panel border border-line bg-paper px-4 py-3 text-sm text-ink shadow-soft"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <span
                className={clsx(
                  'mt-1.5 h-2 w-2 shrink-0 rounded-full',
                  toneDotClasses[item.tone],
                )}
                aria-hidden="true"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium leading-snug text-ink">{item.title}</p>
                {item.description ? (
                  <p className="text-xs leading-snug text-slate">{item.description}</p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Dismiss notification"
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-slate transition-colors hover:bg-mist hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider')
  }
  return ctx
}
