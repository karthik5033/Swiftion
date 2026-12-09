import { Pause, Play } from 'lucide-react'
import clsx from 'clsx'
import { Button, Card, Select } from '../ui'
import { SPEED_OPTIONS, formatSimClock } from './live-utils'

export interface LiveControlsPanelProps {
  tSeconds: number
  playing: boolean
  connected: boolean
  speed: number
  showSwiftion: boolean
  showBaseline: boolean
  onTogglePlay: () => void
  onSpeedChange: (speed: number) => void
  onToggleSwiftion: () => void
  onToggleBaseline: () => void
}

export function LiveControlsPanel({
  tSeconds,
  playing,
  connected,
  speed,
  showSwiftion,
  showBaseline,
  onTogglePlay,
  onSpeedChange,
  onToggleSwiftion,
  onToggleBaseline,
}: LiveControlsPanelProps) {
  const { clock, elapsedMin } = formatSimClock(tSeconds)

  return (
    <Card
      padding="sm"
      className="space-y-3 bg-paper/95 shadow-soft backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2">
          <span className="tnum text-xl font-semibold tracking-tight text-ink">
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

      <div className="flex items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause simulation stream' : 'Resume simulation stream'}
          className="flex-1"
        >
          {playing ? (
            <>
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Play</span>
            </>
          )}
        </Button>

        <Select
          aria-label="Playback speed"
          value={String(speed)}
          onChange={(event) => onSpeedChange(Number(event.target.value))}
          options={SPEED_OPTIONS}
          wrapperClassName="w-20 shrink-0"
          className="tnum h-8 text-xs"
        />
      </div>

      <div className="flex flex-col gap-1.5 border-t border-line pt-2.5">
        <span className="text-xs font-medium text-slate">Fleets on map</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={showSwiftion}
            onClick={onToggleSwiftion}
            className={clsx(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-control border px-2.5 py-1.5 text-xs font-medium transition-colors',
              showSwiftion
                ? 'border-teal/30 bg-teal-soft text-teal'
                : 'border-line bg-paper text-slate hover:bg-mist',
            )}
          >
            <span
              className="h-2 w-2 rounded-full bg-teal"
              aria-hidden="true"
            />
            <span>Swiftion</span>
          </button>

          <button
            type="button"
            aria-pressed={showBaseline}
            onClick={onToggleBaseline}
            className={clsx(
              'inline-flex flex-1 items-center justify-center gap-1.5 rounded-control border px-2.5 py-1.5 text-xs font-medium transition-colors',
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

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-2 text-[11px] text-slate">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-ink" aria-hidden="true" />
          <span>Store</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-teal" aria-hidden="true" />
          <span>Out</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span
            className="h-2 w-2 rounded-full border border-teal bg-teal-soft"
            aria-hidden="true"
          />
          <span>Ready</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-amber/40" aria-hidden="true" />
          <span>Flood</span>
        </span>
      </div>
    </Card>
  )
}
