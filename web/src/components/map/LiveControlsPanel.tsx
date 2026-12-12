import { Pause, Play, RotateCcw } from 'lucide-react'
import type { CopilotPlan } from '../../lib/types'
import clsx from 'clsx'
import { Button, Card, Select } from '../ui'
import {
  SCENARIO_WINDOW_MINUTES,
  SCENARIO_WINDOW_SECONDS,
  SPEED_OPTIONS,
  formatSimClock,
} from './live-utils'

export interface LiveControlsPanelProps {
  tSeconds: number
  playing: boolean
  connected: boolean
  speed: number
  showRushLess: boolean
  showBaseline: boolean
  plan: CopilotPlan | null
  onClearPlan: () => void
  onSeek: (minute: number) => void
  onRestart: () => void
  onTogglePlay: () => void
  onSpeedChange: (speed: number) => void
  onToggleRushLess: () => void
  onToggleBaseline: () => void
  className?: string
}

export function LiveControlsPanel({
  tSeconds,
  playing,
  connected,
  speed,
  showRushLess,
  showBaseline,
  plan,
  onClearPlan,
  onSeek,
  onRestart,
  onTogglePlay,
  onSpeedChange,
  onToggleRushLess,
  onToggleBaseline,
  className,
}: LiveControlsPanelProps) {
  const ended = tSeconds >= SCENARIO_WINDOW_SECONDS
  const { clock, elapsedMin } = formatSimClock(tSeconds)
  const clampedElapsedMin = Math.min(SCENARIO_WINDOW_MINUTES, elapsedMin)
  const clockProgressPct = Math.min(
    100,
    Math.max(0, (Math.max(0, tSeconds) / SCENARIO_WINDOW_SECONDS) * 100),
  )

  return (
    <Card
      padding="sm"
      className={clsx('space-y-3 bg-paper/95 shadow-soft backdrop-blur-sm', className)}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="tnum text-xl font-normal tracking-[-0.02em] text-ink">
            {clock}
          </span>
          <span className="tnum text-xs text-slate">+{elapsedMin} min</span>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-slate">
          <span
            className={clsx(
              'h-2 w-2 rounded-full',
              connected && playing
                ? 'bg-teal'
                : playing
                  ? 'bg-amber'
                  : 'bg-ghost',
            )}
            aria-hidden="true"
          />
          <span>
            {connected && playing
              ? 'Live'
              : playing
                ? 'Connecting'
                : 'Paused'}
          </span>
        </span>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <select aria-label="Jump to simulation time" value="" className="bg-transparent text-slate"
            onChange={(event) => onSeek(Number(event.target.value))}>
            <option value="" disabled>Jump to time</option>
            {[0, 30, 60, 90, 120, 150, 180, 210].map((minute) => (
              <option value={minute} key={minute}>{formatSimClock(minute * 60).clock}</option>
            ))}
          </select>
          <span className="tnum font-medium text-ink">{clock}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Scenario clock progress from 17:30 to 21:15"
          aria-valuemin={0}
          aria-valuemax={SCENARIO_WINDOW_MINUTES}
          aria-valuenow={clampedElapsedMin}
          className="h-1.5 w-full overflow-hidden rounded-full bg-mist"
        >
          <div
            className="h-full rounded-full bg-teal transition-[width] duration-200"
            style={{ width: `${clockProgressPct}%` }}
          />
        </div>
        <div className="tnum flex items-center justify-between text-[11px] text-faint">
          <span>17:30</span>
          <span>21:15</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={onTogglePlay}
          aria-label={ended ? 'Replay simulation' : playing ? 'Pause simulation stream' : 'Resume simulation stream'}
          className="min-h-[40px] flex-1 sm:min-h-0"
        >
          {playing ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{ended ? 'Replay' : 'Play'}</span>
            </>
          )}
        </Button>

        <Button variant="secondary" size="sm" onClick={onRestart} aria-label="Restart and clear injected events" title="Restart and clear injected events">
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </Button>
        <Select
          aria-label="Playback speed"
          value={String(speed)}
          onChange={(event) => onSpeedChange(Number(event.target.value))}
          options={SPEED_OPTIONS}
          wrapperClassName="w-20 shrink-0"
          className="tnum h-10 text-xs sm:h-8"
        />
      </div>

      {plan && (
        <div className="space-y-1 rounded-panel bg-teal-soft p-2 text-xs text-ink">
          <p className="font-semibold">{tSeconds ? 'Active' : 'Loading'} · {plan.recommended}</p>
          {plan.changes.map((change) => <p key={change}>{change}</p>)}
          {plan.policies?.[0] && (
            <p>Projected finish · {plan.policies[0].avg_min} min · {plan.policies[0].on_time_pct}% on time</p>
          )}
          <button type="button" className="font-medium text-teal underline" onClick={onClearPlan}>Return to base scenario</button>
        </div>
      )}

      <div className="flex flex-col gap-1.5 border-t border-line pt-2.5">
        <span className="text-xs font-medium text-slate">Fleets on map</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={showRushLess}
            onClick={onToggleRushLess}
            className={clsx(
              'inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-control border px-2.5 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:py-1.5',
              showRushLess
                ? 'border-teal/30 bg-teal-soft text-teal'
                : 'border-line bg-paper text-slate hover:bg-mist',
            )}
          >
            <span
              className="h-2 w-2 rounded-full bg-teal"
              aria-hidden="true"
            />
            <span>RushLess</span>
          </button>

          <button
            type="button"
            aria-pressed={showBaseline}
            onClick={onToggleBaseline}
            className={clsx(
              'inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-control border px-2.5 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:py-1.5',
              showBaseline
                ? 'border-line bg-mist text-ink'
                : 'border-line bg-paper text-slate hover:bg-mist',
            )}
          >
            <span
              className="h-2 w-2 rounded-full bg-ghost"
              aria-hidden="true"
            />
            <span>Baseline ghosts</span>
          </button>
        </div>
      </div>
    </Card>
  )
}
