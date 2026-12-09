import type {
  AblationResult,
  CopilotRequest,
  CopilotResponse,
  DecisionDetail,
  EtaQuoteRequest,
  EtaQuoteResponse,
  JudgeRequest,
  JudgeResult,
  LoginRequest,
  LoginResponse,
  MetaResponse,
  RiderSummary,
  ScenarioItem,
  SimCompareRequest,
  SimCompareResult,
  SimRunRequest,
  SimRunResult,
  StoreSummary,
} from './types'

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(path, { ...init, headers })
  if (!response.ok) {
    let detail = response.statusText || 'Request failed'
    try {
      const payload = (await response.json()) as { detail?: string }
      if (payload?.detail) detail = payload.detail
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(response.status, detail)
  }

  return (await response.json()) as T
}

function query(params: Record<string, string | number>): string {
  const sp = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    sp.set(key, String(value))
  }
  return sp.toString()
}

export function openLive(scenario: string, seed: number, speed = 1): WebSocket {
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws'
  const qs = query({ scenario, seed, speed })
  return new WebSocket(`${proto}://${window.location.host}/ws/live?${qs}`)
}

export const api = {
  login: (payload: LoginRequest) =>
    request<LoginResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  meta: () => request<MetaResponse>('/api/meta'),

  scenarios: () => request<ScenarioItem[]>('/api/scenarios'),

  simRun: (payload: SimRunRequest) =>
    request<SimRunResult>('/api/sim/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simCompare: (payload: SimCompareRequest) =>
    request<SimCompareResult>('/api/sim/compare', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simAblation: (payload: SimCompareRequest) =>
    request<AblationResult>('/api/sim/ablation', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  simJudge: (payload: JudgeRequest) =>
    request<JudgeResult>('/api/sim/judge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  etaQuote: (payload: EtaQuoteRequest) =>
    request<EtaQuoteResponse>('/api/eta/quote', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  riders: (scenario: string, seed: number) =>
    request<RiderSummary[]>(`/api/riders?${query({ scenario, seed })}`),

  stores: (scenario: string, seed: number) =>
    request<StoreSummary[]>(`/api/stores?${query({ scenario, seed })}`),

  decision: (orderId: string, scenario: string, seed: number) =>
    request<DecisionDetail>(
      `/api/decisions/${encodeURIComponent(orderId)}?${query({ scenario, seed })}`,
    ),

  copilot: (payload: CopilotRequest) =>
    request<CopilotResponse>('/api/copilot', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  openLive,
}
