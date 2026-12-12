import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { api } from '../../lib/api'
import type { SimCompareResult } from '../../lib/types'
import type { CityStage } from '../three/CityScene'
import { SceneSkeleton } from '../three/SceneSkeleton'
import { useReducedMotion } from '../three/useReducedMotion'
import { Skeleton } from '../ui'

const CityScene = lazy(() => import('../three/CityScene'))

interface StageItem {
  stage: Extract<CityStage, 1 | 2 | 3 | 4>
  label: string
}

const STAGE_ITEMS: readonly StageItem[] = [
  { stage: 1, label: 'Forecasting demand' },
  { stage: 2, label: 'Repositioning riders' },
  { stage: 3, label: 'Batching routes' },
  { stage: 4, label: 'Routing around floods' },
]

const STAGE_INTERVAL_MS = 4000

interface PreviewStat {
  label: string
  value: string
  detail: string
  toneClass: string
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return true
    }
    return window.matchMedia('(min-width: 1024px)').matches
  })

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return
    }
    const media = window.matchMedia('(min-width: 1024px)')
    const onChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches)
    setIsDesktop(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  return isDesktop
}

function formatSigned(value: number, decimals = 1): string {
  const fixed = Math.abs(value).toFixed(decimals)
  if (value > 0) return `+${fixed}`
  if (value < 0) return `−${fixed}`
  return fixed
}

/** Desktop right-hand preview panel with cycling 3D city diorama and live benchmark stats. */
export function LoginPreviewPanel() {
  const isDesktop = useIsDesktop()
  const reducedMotion = useReducedMotion()
  const [stageIndex, setStageIndex] = useState(0)
  const [compare, setCompare] = useState<SimCompareResult | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)

  useEffect(() => {
    if (!isDesktop || reducedMotion) return
    const timer = window.setTimeout(() => {
      setStageIndex((prev) => (prev + 1) % STAGE_ITEMS.length)
    }, STAGE_INTERVAL_MS)
    return () => window.clearTimeout(timer)
  }, [isDesktop, reducedMotion, stageIndex])

  useEffect(() => {
    if (!isDesktop) return
    let active = true
    setStatsLoading(true)

    api
      .simCompare({ scenario: 'monsoon_evening', seed: 7 })
      .then((result) => {
        if (!active) return
        setCompare(result)
        setStatsLoading(false)
      })
      .catch(() => {
        if (!active) return
        setCompare(null)
        setStatsLoading(false)
      })

    return () => {
      active = false
    }
  }, [isDesktop])

  const statItems = useMemo<PreviewStat[]>(() => {
    if (!compare) return []
    const bk = compare.baseline.kpi
    const sk = compare.rushless.kpi
    const { delta } = compare

    return [
      {
        label: 'Avg delivery time',
        value: `${sk.avg_min.toFixed(1)} min`,
        detail: `vs ${bk.avg_min.toFixed(1)} min baseline`,
        toneClass: 'text-ink',
      },
      {
        label: 'On-time delta',
        value: `${formatSigned(delta.on_time_pts)} pts`,
        detail: `${sk.on_time_pct.toFixed(1)}% vs ${bk.on_time_pct.toFixed(1)}%`,
        toneClass:
          delta.on_time_pts > 0
            ? 'text-teal'
            : delta.on_time_pts < 0
              ? 'text-rose'
              : 'text-ink',
      },
      {
        label: 'Cost per order',
        value: `${formatSigned(delta.cost_pct)}%`,
        detail: `₹${sk.cost_per_order.toFixed(1)} vs ₹${bk.cost_per_order.toFixed(1)}`,
        toneClass:
          delta.cost_pct < 0
            ? 'text-teal'
            : delta.cost_pct > 0
              ? 'text-rose'
              : 'text-ink',
      },
    ]
  }, [compare])

  const activeStage = STAGE_ITEMS[stageIndex] ?? STAGE_ITEMS[0]

  return (
    <aside className="hidden flex-col justify-between border-l border-line bg-mist p-12 lg:flex xl:p-16">
      <div className="flex flex-1 flex-col justify-center">
        <div className="w-full">
          <div className="h-[360px] w-full overflow-hidden rounded-hero border border-line bg-paper xl:h-[430px]">
            {isDesktop ? (
              <Suspense fallback={<SceneSkeleton className="border-0 !bg-paper" />}>
                <CityScene stage={activeStage.stage} />
              </Suspense>
            ) : null}
          </div>

          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">{activeStage.label}</p>
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Simulation stage">
              {STAGE_ITEMS.map((item, idx) => {
                const isActive = idx === stageIndex
                return (
                  <button
                    key={item.stage}
                    type="button"
                    onClick={() => setStageIndex(idx)}
                    aria-label={item.label}
                    aria-pressed={isActive}
                    className={`h-1.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal focus-visible:ring-offset-2 ${
                      isActive ? 'w-6 bg-teal' : 'w-2 bg-line hover:bg-faint'
                    }`}
                  />
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {statsLoading ? (
        <div
          className="grid grid-cols-3 gap-6 border-t border-line pt-6"
          aria-label="Loading simulation metrics"
        >
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <Skeleton className="h-3.5 w-24 bg-line/70" />
              <Skeleton className="h-7 w-20 bg-line/70" />
              <Skeleton className="h-3 w-28 bg-line/70" />
            </div>
          ))}
        </div>
      ) : statItems.length > 0 ? (
        <div className="grid grid-cols-3 gap-6 border-t border-line pt-6">
          {statItems.map((item) => (
            <div key={item.label}>
              <p className="text-xs text-slate">{item.label}</p>
              <p className={`tnum mt-1 text-2xl font-semibold tracking-tight ${item.toneClass}`}>
                {item.value}
              </p>
              <p className="tnum mt-1 text-xs text-slate">{item.detail}</p>
            </div>
          ))}
        </div>
      ) : null}
    </aside>
  )
}
