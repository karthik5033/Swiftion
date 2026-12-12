import { LiveConnection, type LiveSetup } from './live'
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
      const payload = (await response.json()) as { detail?: string | { msg: string }[] }
      if (typeof payload?.detail === 'string') detail = payload.detail
      else if (Array.isArray(payload?.detail)) detail = payload.detail[0]?.msg || detail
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

export function openLive(scenario: string, seed: number, speed: number, setup: LiveSetup): LiveConnection {
  return new LiveConnection(scenario, seed, speed, setup)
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

  etaQuote: (payload: EtaQuoteRequest, signal?: AbortSignal) =>
    request<EtaQuoteResponse>('/api/eta/quote', {
      signal,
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

  copilot: (payload: CopilotRequest, signal?: AbortSignal) =>
    request<CopilotResponse>('/api/copilot', {
      signal,
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  openLive,
}
