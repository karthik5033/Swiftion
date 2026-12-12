import { useMemo } from 'react'
import { ArrowRight } from 'lucide-react'
import { Badge, Button, Card } from '../../components/ui'
import type { AblationStep, Lever } from '../../lib/types'

interface DifferenceItem {
  id: string
  name: string
  description: string
  savedMin: number | null
}

export interface OverviewDifferencesProps {
  steps: AblationStep[]
  levers: Lever[]
}

function formatLeverName(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ')
}

function buildDifferences(steps: AblationStep[], levers: Lever[]): DifferenceItem[] {
  const byId = new Map(levers.map((l) => [l.id, l]))

  if (steps.length > 1) {
    const diffs: DifferenceItem[] = []
    for (let i = 1; i < steps.length; i += 1) {
      const prev = steps[i - 1]
      const curr = steps[i]
      const meta = byId.get(curr.lever)
      diffs.push({
        id: curr.lever,
        name: meta?.name ?? formatLeverName(curr.lever),
        description: meta?.description ?? '',
        savedMin: Number((prev.avg_min - curr.avg_min).toFixed(2)),
      })
    }
    return diffs.sort((a, b) => (b.savedMin ?? 0) - (a.savedMin ?? 0)).slice(0, 4)
  }

  return levers.slice(0, 4).map((l) => ({
    id: l.id,
    name: l.name,
    description: l.description,
    savedMin: null,
  }))
}

export function OverviewDifferences({ steps, levers }: OverviewDifferencesProps) {
  const differences = useMemo(() => buildDifferences(steps, levers), [steps, levers])

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h3 className="text-base font-medium tracking-[-0.01em] text-ink">What made the difference</h3>
          <p className="text-xs text-slate">
            Top operational levers reducing delivery time on this seed.
          </p>
        </div>
        <Button variant="ghost" size="sm" to="/app/analytics" className="min-h-[40px] self-start sm:self-auto lg:min-h-0">
          <span>View analytics</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {differences.length > 0 ? (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {differences.map((item) => (
            <li
              key={item.id}
              className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
            >
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-ink">{item.name}</p>
                {item.description ? (
                  <p className="text-xs text-slate">{item.description}</p>
                ) : null}
              </div>
              {item.savedMin !== null ? (
                <Badge
                  tone={item.savedMin > 0 ? 'teal' : 'neutral'}
                  className="tnum self-start sm:self-center"
                >
                  {item.savedMin > 0
                    ? `-${item.savedMin.toFixed(2)} min`
                    : item.savedMin < 0
                      ? `+${Math.abs(item.savedMin).toFixed(2)} min`
                      : '0.00 min'}
                </Badge>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate">
          Inspect full lever ablation and fairness breakdowns in Analytics.
        </p>
      )}
    </Card>
  )
}
