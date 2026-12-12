import type { LiveTick, Playback } from './types'

export interface LiveSetup {
  from_t: number
  playback?: Playback
  chaos: { kind: string; t: number }[]
}

const SPAN_MIN = 3 // sim minutes per HTTP chunk
const STEP_MIN = 0.25 // sim minutes per tick (matches the engine's DT)

/**
 * Live stream with the WebSocket surface Live.tsx already uses (readyState, onopen, onmessage,
 * onerror, onclose, send, close). It tries /ws/live first and falls back to stateless HTTP chunks
 * from /api/live/chunk when the socket cannot connect, e.g. on Vercel serverless functions.
 * Set VITE_LIVE_TRANSPORT=http to skip the socket attempt.
 */
export class LiveConnection {
  readyState: number = WebSocket.CONNECTING
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: (() => void) | null = null

  private ws: WebSocket | null = null
  private gotMessage = false
  private closed = false
  // HTTP mode state
  private http = false
  private queue: LiveTick[] = []
  private cursor = 0 // sim minute up to which frames are fetched
  private shownT = 0 // sim minute of the last frame handed to the page
  private setup: LiveSetup
  private done = false
  private fetching = false
  private generation = 0
  private timer: ReturnType<typeof setInterval> | null = null

  private scenario: string
  private seed: number
  private speed: number

  constructor(scenario: string, seed: number, speed: number, setup: LiveSetup) {
    this.setup = setup
    this.shownT = this.cursor = setup.from_t
    this.scenario = scenario
    this.seed = seed
    this.speed = speed
    if (import.meta.env.VITE_LIVE_TRANSPORT === 'http') {
      this.startHttp()
    } else {
      this.startSocket()
    }
  }

  send(data: string) {
    if (this.ws && !this.http) {
      this.ws.send(data)
      return
    }
    try {
      const msg = JSON.parse(data) as { chaos?: string }
      if (!msg.chaos) return
      // replay from what the viewer currently sees, with the chaos applied at that minute
      this.setup.chaos.push({ kind: msg.chaos, t: this.shownT })
      this.queue = []
      this.cursor = this.shownT
      this.done = false
      this.generation += 1
      this.fetching = false
      void this.fetchChunk()
    } catch {
      // ignore malformed messages, like the socket server does
    }
  }

  close() {
    if (this.closed) return
    this.closed = true
    this.readyState = WebSocket.CLOSED
    if (this.timer) clearInterval(this.timer)
    this.generation += 1
    if (this.ws && this.ws.readyState <= WebSocket.OPEN) this.ws.close()
    this.onclose?.()
  }

  private startSocket() {
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const qs = new URLSearchParams({
      scenario: this.scenario,
      seed: String(this.seed),
      speed: String(this.speed),
      setup: JSON.stringify(this.setup),
    })
    const ws = new WebSocket(`${proto}://${window.location.host}/ws/live?${qs}`)
    this.ws = ws
    ws.onopen = () => {
      if (this.closed) return
      this.readyState = WebSocket.OPEN
      this.onopen?.()
    }
    ws.onmessage = (event) => {
      this.gotMessage = true
      this.onmessage?.({ data: String(event.data) })
    }
    ws.onerror = () => {
      if (!this.gotMessage) return // handled as a fallback in onclose
      this.onerror?.()
    }
    ws.onclose = () => {
      if (this.closed) return
      if (!this.gotMessage) {
        this.ws = null
        this.startHttp()
        return
      }
      this.readyState = WebSocket.CLOSED
      this.onclose?.()
    }
  }

  private startHttp() {
    this.http = true
    void this.fetchChunk().then(() => {
      if (this.closed || this.readyState === WebSocket.CLOSED) return
      this.readyState = WebSocket.OPEN
      this.onopen?.()
      const tickMs = Math.max(4, (STEP_MIN * 1000) / Math.max(0.25, this.speed))
      this.timer = setInterval(() => this.tick(), tickMs)
    })
  }

  private tick() {
    if (this.closed) return
    // one engine step = one baseline + one rushless frame
    for (let i = 0; i < 2 && this.queue.length; i += 1) {
      const frame = this.queue.shift()!
      if (frame.fleet === 'rushless') this.shownT = frame.t / 60
      this.onmessage?.({ data: JSON.stringify(frame) })
    }
    if (this.queue.length < 24 && !this.done) void this.fetchChunk()
    if (!this.queue.length && this.done) this.close()
  }

  private async fetchChunk() {
    if (this.fetching || this.done || this.closed) return
    this.fetching = true
    const gen = this.generation
    try {
      const res = await fetch('/api/live/chunk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scenario: this.scenario,
          seed: this.seed,
          from_t: this.cursor,
          span: SPAN_MIN,
          chaos: this.setup.chaos,
          playback: this.setup.playback,
        }),
      })
      if (!res.ok) throw new Error(`live chunk ${res.status}`)
      const body = (await res.json()) as { frames: LiveTick[]; t: number; done: boolean }
      if (gen !== this.generation || this.closed) return
      this.queue.push(...body.frames)
      this.cursor = body.t
      this.done = body.done
    } catch {
      if (gen !== this.generation || this.closed) return
      this.onerror?.()
      this.close()
    } finally {
      if (gen === this.generation) this.fetching = false
    }
  }
}
