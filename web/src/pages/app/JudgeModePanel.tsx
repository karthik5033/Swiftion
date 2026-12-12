import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, Check, Copy, FlaskConical, Loader2, Play } from 'lucide-react'
import clsx from 'clsx'
import { Button, Card, EmptyState, Select, Skeleton, useToast } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import type { JudgeResult } from '../../lib/types'

const SEED_OPTIONS = [
  { value: '1', label: '1 seed' },
  { value: '3', label: '3 seeds' },
  { value: '5', label: '5 seeds' },
  { value: '10', label: '10 seeds' },
]

export interface JudgeModePanelProps {
  scenarioId: string
  scenarioName: string
}

function formatDeltaPct(baselineAvg: number, rushlessAvg: number) {
  if (!baselineAvg) return { label: '0.0%', improved: true }
  const pct = ((rushlessAvg - baselineAvg) / baselineAvg) * 100
  return {
    label: `${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`,
    improved: pct <= 0,
  }
}

export function JudgeModePanel({ scenarioId, scenarioName }: JudgeModePanelProps) {
  const { toast } = useToast()
  const [fresh, setFresh] = useState(false)
  const [seedsCount, setSeedsCount] = useState('5')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ scenarioId: string; data: JudgeResult } | null>(null)
  const [copiedHash, setCopiedHash] = useState(false)

  const copyTimerRef = useRef<number | null>(null)
  const runSeqRef = useRef(0)

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [])

  const handleRun = useCallback(() => {
    const seeds = Number.parseInt(seedsCount, 10) || 5
    const seq = ++runSeqRef.current
    const target = scenarioId

    setLoading(true)
    setError(null)
    setCopiedHash(false)

    api
      .simJudge({ scenario: target, seeds, fresh })
      .then((data) => {
        if (runSeqRef.current !== seq) return
        setResult({ scenarioId: target, data })
        setLoading(false)
        toast({
          title: 'Judge mode finished',
          description: scenarioName + ' · ' + data.rows.length + (data.rows.length === 1 ? ' seed' : ' seeds'),
          tone: 'teal',
        })
      })
      .catch((err: unknown) => {
        if (runSeqRef.current !== seq) return
        const msg =
          err instanceof ApiError ? err.message : 'Judge mode benchmark failed. Please retry.'
        setError(msg)
        setLoading(false)
      })
  }, [scenarioId, scenarioName, seedsCount, fresh, toast])

  const handleCopyHash = useCallback(async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash)
      setCopiedHash(true)
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedHash(false)
      }, 2000)
    } catch {
      // Ignore clipboard permission errors in restricted contexts
    }
  }, [])

  const visible = result && result.scenarioId === scenarioId ? result.data : null

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h3 className="text-lg font-normal tracking-[-0.02em] text-ink">Judge mode</h3>
          <p className="text-sm text-slate">
            Benchmark <span className="font-medium text-ink">{scenarioName}</span> across
            identical baseline and RushLess order streams.
            {fresh && ' Fresh runs use one or three seeds to keep the demo within the hosting time limit.'}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <Select
            label="Benchmark source"
            value={fresh ? 'live' : 'saved'}
            options={[{ value: 'saved', label: 'Saved results' }, { value: 'live', label: 'Fresh simulation' }]}
            disabled={loading}
            onChange={(event) => {
              setFresh(event.target.value === 'live')
              setSeedsCount(event.target.value === 'live' ? '1' : '5')
              setResult(null)
              setError(null)
            }}
          />
          <Select
            label="Seeds count"
            value={seedsCount}
            onChange={(event) => { setSeedsCount(event.target.value); setResult(null) }}
            options={fresh ? SEED_OPTIONS.filter((option) => Number(option.value) <= 3) : SEED_OPTIONS}
            disabled={loading}
            wrapperClassName="w-36"
            className="h-10 lg:h-9"
          />
          <Button variant="primary" onClick={handleRun} disabled={loading} className="min-h-[40px] lg:min-h-0">
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Run judge mode</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-4" aria-live="polite">
          <div className="flex items-center gap-2.5 text-sm text-slate">
            <Loader2 className="h-4 w-4 animate-spin text-teal" aria-hidden="true" />
            <span>
              {fresh ? 'Running both fleets from scratch' : 'Loading saved results'} for {scenarioName}…
            </span>
          </div>
          <div className="space-y-2">
            {Array.from({ length: Number(seedsCount) || 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-9 w-full" />
            ))}
          </div>
        </div>
      ) : error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose" aria-hidden="true" />}
          title="Judge mode run failed"
          description={error}
          action={
            <Button variant="primary" onClick={handleRun} className="min-h-[40px] lg:min-h-0">
              Retry
            </Button>
          }
        />
      ) : visible ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="tnum text-sm text-slate">
              {visible.source === 'precomputed' ? 'Saved benchmark' : 'Fresh simulation'} · {visible.rows.length} {visible.rows.length === 1 ? 'seed' : 'seeds'} for{' '}
              <span className="font-medium text-ink">{scenarioName}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate">Seed hash</span>
              <code className="tnum max-w-full truncate rounded-control border border-line bg-mist px-2.5 py-1 font-mono text-xs text-ink">
                {visible.seed_hash}
              </code>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleCopyHash(visible.seed_hash)}
                aria-label="Copy seed hash"
                className="min-h-[40px] lg:min-h-0"
              >
                {copiedHash ? (
                  <Check className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedHash ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-panel border border-line">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-mist/60 text-xs font-medium text-slate">
                  <th scope="col" className="px-4 py-3">Seed</th>
                  <th scope="col" className="px-4 py-3 text-right">Baseline avg</th>
                  <th scope="col" className="px-4 py-3 text-right">RushLess avg</th>
                  <th scope="col" className="px-4 py-3 text-right">Baseline on-time</th>
                  <th scope="col" className="px-4 py-3 text-right">RushLess on-time</th>
                  <th scope="col" className="px-4 py-3 text-right">Delta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visible.rows.map((row) => {
                  const delta = formatDeltaPct(row.baseline_avg, row.rushless_avg)
                  return (
                    <tr key={row.seed} className="hover:bg-mist/30">
                      <td className="tnum px-4 py-3 font-medium text-ink">#{row.seed}</td>
                      <td className="tnum px-4 py-3 text-right text-slate">
                        {row.baseline_avg.toFixed(2)} min
                      </td>
                      <td className="tnum px-4 py-3 text-right font-medium text-ink">
                        {row.rushless_avg.toFixed(2)} min
                      </td>
                      <td className="tnum px-4 py-3 text-right text-slate">
                        {row.baseline_on_time.toFixed(1)}%
                      </td>
                      <td className="tnum px-4 py-3 text-right font-medium text-ink">
                        {row.rushless_on_time.toFixed(1)}%
                      </td>
                      <td
                        className={clsx(
                          'tnum px-4 py-3 text-right font-medium',
                          delta.improved ? 'text-teal' : 'text-rose',
                        )}
                      >
                        {delta.label}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                {(() => {
                  const { mean, std } = visible
                  const meanDelta = formatDeltaPct(mean.baseline_avg, mean.rushless_avg)
                  return (
                    <tr className="border-t border-line bg-mist/70 font-medium text-ink">
                      <td className="px-4 py-3">Mean ± std</td>
                      <td className="tnum px-4 py-3 text-right text-slate">
                        {mean.baseline_avg.toFixed(2)} ± {std.baseline_avg.toFixed(2)} min
                      </td>
                      <td className="tnum px-4 py-3 text-right text-ink">
                        {mean.rushless_avg.toFixed(2)} ± {std.rushless_avg.toFixed(2)} min
                      </td>
                      <td className="tnum px-4 py-3 text-right text-slate">
                        {mean.baseline_on_time.toFixed(1)} ± {std.baseline_on_time.toFixed(1)}%
                      </td>
                      <td className="tnum px-4 py-3 text-right text-ink">
                        {mean.rushless_on_time.toFixed(1)} ± {std.rushless_on_time.toFixed(1)}%
                      </td>
                      <td
                        className={clsx(
                          'tnum px-4 py-3 text-right',
                          meanDelta.improved ? 'text-teal' : 'text-rose',
                        )}
                      >
                        {meanDelta.label}
                      </td>
                    </tr>
                  )
                })()}
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          icon={<FlaskConical className="h-5 w-5" aria-hidden="true" />}
          title="Ready to run judge mode"
          description="Choose a seed count and run multi-seed validation for the selected scenario."
        />
      )}
    </Card>
  )
}
