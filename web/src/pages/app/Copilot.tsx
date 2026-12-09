import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, RotateCcw, Send, Sparkles } from 'lucide-react'
import { CopilotMessage, type ChatMessage } from '../../components/copilot/CopilotMessage'
import { Badge, Button, Card, Logo } from '../../components/ui'
import { api, ApiError } from '../../lib/api'
import { useSim } from '../../lib/sim-context'

const SUGGESTED_PROMPTS = [
  'What if it pours in Koramangala at 7 pm and 8 riders log off?',
  'Milk runs out at HSR Sector 2 at 6 pm',
  'Match night with 10 riders absent',
  'Most orders go to gated high-rises tonight',
]

function formatScenarioName(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part, idx) => (idx === 0 ? part.charAt(0).toUpperCase() + part.slice(1) : part))
    .join(' ')
}

export function Copilot() {
  const { scenario, seed } = useSim()
  const navigate = useNavigate()

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<{ text: string; failedPrompt: string } | null>(null)
  const threadEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending, error])

  const sendPrompt = useCallback(
    async (rawText: string, appendUserBubble = true) => {
      const trimmed = rawText.trim()
      if (!trimmed || sending) return

      setError(null)
      if (appendUserBubble) {
        const userMsg: ChatMessage = {
          id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'user',
          text: trimmed,
        }
        setMessages((prev) => [...prev, userMsg])
        setDraft('')
      }

      setSending(true)
      try {
        const res = await api.copilot({ message: trimmed, scenario })
        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          text: res.reply,
          response: res,
        }
        setMessages((prev) => [...prev, assistantMsg])
      } catch (err: unknown) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Unable to reach the operations copilot. Please try again.'
        setError({ text: msg, failedPrompt: trimmed })
      } finally {
        setSending(false)
      }
    },
    [scenario, sending],
  )

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendPrompt(draft)
    }
  }

  const handleDismissPlan = useCallback((id: string) => {
    setMessages((prev) =>
      prev.map((item) => (item.id === id ? { ...item, planDismissed: true } : item)),
    )
  }, [])

  const handleApplyToLive = useCallback(() => {
    navigate('/app/live')
  }, [navigate])

  const isEmpty = messages.length === 0 && !sending && !error

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink">Copilot</h2>
          <p className="text-sm text-slate">
            Test operational disruptions, inspect before/after KPIs, and compact dispatch state with TOON.
          </p>
        </div>
        {messages.length > 0 ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setMessages([])
              setError(null)
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear chat</span>
          </Button>
        ) : null}
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card padding="none" className="flex min-h-[540px] flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto p-6">
            {isEmpty ? (
              <div className="flex h-full flex-col justify-center space-y-5 py-8">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-sm font-medium text-teal">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>Ask a what-if question</span>
                  </div>
                  <p className="max-w-xl text-sm text-slate">
                    Describe rain, rider dropouts, dark-store stockouts, or high-rise gate spikes.
                    Swiftion simulates the counterfactual against baseline on the current scenario.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2" aria-label="Suggested prompts">
                  {SUGGESTED_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendPrompt(prompt)}
                      className="rounded-full border border-line bg-mist/60 px-3.5 py-2 text-left text-xs font-medium text-ink transition-colors hover:border-teal/40 hover:bg-teal-soft/50"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {messages.map((msg) => (
                  <CopilotMessage
                    key={msg.id}
                    message={msg}
                    onApplyToLive={handleApplyToLive}
                    onDismissPlan={handleDismissPlan}
                  />
                ))}

                {sending ? (
                  <div className="flex items-start gap-3 bg-paper" aria-live="polite">
                    <div
                      className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-control border border-line bg-paper"
                      aria-hidden="true"
                    >
                      <Logo showWordmark={false} size="sm" />
                    </div>
                    <div className="flex items-center gap-2 pt-1.5 text-sm text-slate">
                      <span className="inline-flex items-center gap-1" aria-label="Simulating response">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal" />
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal [animation-delay:150ms]" />
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal [animation-delay:300ms]" />
                      </span>
                      <span className="text-xs text-faint">Simulating scenario...</span>
                    </div>
                  </div>
                ) : null}

                {error ? (
                  <div className="flex items-start gap-3 rounded-panel border border-rose/30 bg-rose/5 p-4">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose" aria-hidden="true" />
                    <div className="flex-1 space-y-2">
                      <p className="text-sm text-ink">{error.text}</p>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void sendPrompt(error.failedPrompt, false)}
                      >
                        Retry
                      </Button>
                    </div>
                  </div>
                ) : null}

                <div ref={threadEndRef} />
              </div>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault()
              void sendPrompt(draft)
            }}
            className="border-t border-line bg-paper p-4"
          >
            <div className="flex items-end gap-2.5">
              <textarea
                rows={2}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about rain, rider shortages, stockouts, or high-rise demand..."
                aria-label="Message operations copilot"
                disabled={sending}
                className="min-h-[44px] flex-1 resize-none rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink transition-colors placeholder:text-faint hover:border-faint focus:border-teal disabled:bg-mist"
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                disabled={sending || !draft.trim()}
                aria-label="Send message"
                className="h-10 shrink-0"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Send</span>
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-faint">
              Press Enter to send, Shift+Enter for a new line.
            </p>
          </form>
        </Card>

        <aside className="space-y-4">
          <Card padding="sm" tone="mist" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Active context</h3>
              <Badge tone="teal">TOON enabled</Badge>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate">Scenario</dt>
                <dd className="font-medium text-ink">{formatScenarioName(scenario)}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate">Seed</dt>
                <dd className="tnum font-medium text-ink">{seed}</dd>
              </div>
              <div className="flex items-center justify-between gap-2">
                <dt className="text-slate">Zone</dt>
                <dd className="font-medium text-ink">Bengaluru South</dd>
              </div>
            </dl>
          </Card>

          <Card padding="sm" className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">How TOON works</h3>
            <p className="text-xs leading-relaxed text-slate">
              Store queues and active rider telemetry are serialized in Token-Oriented Object
              Notation instead of verbose JSON keys, cutting prompt size while preserving exact
              coordinates and counts.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  )
}
