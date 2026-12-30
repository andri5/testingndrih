import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Bot, GripHorizontal, Loader2, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import { aiAPI } from '../services/api'
import { useAppI18nStore } from '../store/appI18nStore'

/**
 * AiGuideWidget — floating in-app AI guide (bottom-right).
 * Calls the backend `/api/ai` proxy so the provider API key never reaches the browser.
 */

const STORAGE_KEY = 'tsn.aiChat.v1'
const POS_KEY = 'tsn.aiChatPos'
const MAX_STORED_MESSAGES = 30
const HISTORY_TURNS = 10
const MAX_MESSAGE_LENGTH = 2000
// Power-user accounts (unlimited AI) get a longer input and more chat history.
const HISTORY_TURNS_POWER = 16
const MAX_MESSAGE_LENGTH_POWER = 6000
const DRAG_MARGIN = 8

const COPY = {
  en: {
    launcherOpen: 'Open AI guide',
    launcherClose: 'Close AI guide',
    title: 'AI Guide',
    subtitle: 'Ask how to use this app',
    greeting:
      'Hi! I can guide you through Cases, Test Runs, Bugs, and Tools. Pick a question below or type your own.',
    templates: [
      'How do I create a Test Run?',
      'What is the difference between Manual and Automated mode?',
      'How do I share a bug with a developer?',
      'How do I search everything with Ctrl+K?',
    ],
    placeholder: 'Ask about this app…',
    send: 'Send',
    reset: 'Reset chat',
    thinking: 'Thinking…',
    errorGeneric: 'Failed to reach the AI. Please try again.',
    errorTimeout: 'The AI took too long to answer. Please try again.',
    quotaLeft: (n, total) =>
      total ? `${n} of ${total} AI questions left today` : `${n} AI question(s) left today`,
    quotaUnlimited: 'Unlimited AI · advanced mode',
    dragHint: 'Drag to move · double-click to reset position',
    blockedTitle: 'AI is unavailable right now',
    blocked: {
      not_configured: 'AI is not configured on the server yet. Ask an admin to set AI_ENABLED=true and OPENAI_API_KEY.',
      provider_cooldown: 'The AI provider is busy right now. Try again in 1–2 minutes.',
      global_daily: 'The server AI quota for today is used up. Try again tomorrow.',
      user_daily: 'Your daily AI quota is used up. Try again tomorrow.',
      user_hourly: 'Your hourly AI quota is used up. Try again in about an hour.',
      default: 'AI is unavailable right now. Please try again later.',
    },
    statusError: 'Could not check AI status.',
    retry: 'Retry',
  },
  id: {
    launcherOpen: 'Buka AI Guide',
    launcherClose: 'Tutup AI Guide',
    title: 'AI Guide',
    subtitle: 'Tanya cara pakai aplikasi ini',
    greeting:
      'Halo! Saya bisa bantu jelaskan Cases, Test Runs, Bugs, dan Tools. Pilih pertanyaan di bawah atau ketik sendiri.',
    templates: [
      'Bagaimana cara membuat Test Run?',
      'Apa bedanya mode Manual dan Automated?',
      'Bagaimana cara share bug ke developer?',
      'Bagaimana cara mencari semua data dengan Ctrl+K?',
    ],
    placeholder: 'Tanya tentang aplikasi ini…',
    send: 'Kirim',
    reset: 'Reset percakapan',
    thinking: 'Sedang berpikir…',
    errorGeneric: 'Gagal menghubungi AI. Coba lagi.',
    errorTimeout: 'AI terlalu lama menjawab. Coba lagi.',
    quotaLeft: (n, total) =>
      total ? `Sisa ${n} dari ${total} pertanyaan AI hari ini` : `Sisa ${n} pertanyaan AI hari ini`,
    quotaUnlimited: 'AI tanpa batas · mode lanjutan',
    dragHint: 'Geser untuk pindah · double-click untuk reset posisi',
    blockedTitle: 'AI sedang tidak tersedia',
    blocked: {
      not_configured: 'AI belum dikonfigurasi di server. Minta admin set AI_ENABLED=true dan OPENAI_API_KEY.',
      provider_cooldown: 'Provider AI sedang sibuk. Coba lagi 1–2 menit.',
      global_daily: 'Kuota AI server untuk hari ini sudah habis. Coba lagi besok.',
      user_daily: 'Kuota AI harian Anda sudah habis. Coba lagi besok.',
      user_hourly: 'Kuota AI per jam Anda sudah habis. Tunggu sekitar 1 jam.',
      default: 'AI sedang tidak tersedia. Coba lagi nanti.',
    },
    statusError: 'Gagal cek status AI.',
    retry: 'Coba lagi',
  },
}

function readStoredMessages() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (m) =>
          m &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim()
      )
      .slice(-MAX_STORED_MESSAGES)
  } catch {
    return []
  }
}

function storeMessages(messages) {
  try {
    if (!messages.length) {
      sessionStorage.removeItem(STORAGE_KEY)
      return
    }
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)))
  } catch {
    /* storage unavailable — chat still works in-memory */
  }
}

function readStoredPos() {
  try {
    const raw = localStorage.getItem(POS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && Number.isFinite(parsed.dx) && Number.isFinite(parsed.dy)) {
      return { dx: parsed.dx, dy: parsed.dy }
    }
  } catch {
    /* ignore */
  }
  return null
}

function saveStoredPos(pos) {
  try {
    if (!pos) {
      localStorage.removeItem(POS_KEY)
      return
    }
    localStorage.setItem(POS_KEY, JSON.stringify({ dx: Math.round(pos.dx), dy: Math.round(pos.dy) }))
  } catch {
    /* ignore */
  }
}

/** Keeps the dragged panel inside the viewport (with a small margin). */
function clampPanelOffset(panel, dx, dy) {
  if (!panel || typeof window === 'undefined') return { dx, dy }
  const rect = panel.getBoundingClientRect()
  const baseLeft = rect.left - dx
  const baseTop = rect.top - dy
  const maxLeft = Math.max(DRAG_MARGIN, window.innerWidth - rect.width - DRAG_MARGIN)
  const maxTop = Math.max(DRAG_MARGIN, window.innerHeight - rect.height - DRAG_MARGIN)
  const left = Math.min(Math.max(baseLeft + dx, DRAG_MARGIN), maxLeft)
  const top = Math.min(Math.max(baseTop + dy, DRAG_MARGIN), maxTop)
  return { dx: left - baseLeft, dy: top - baseTop }
}

const BULLET_RE = /^[-*•]\s+(.*)$/
const NUMBERED_RE = /^\d+[.)]\s+(.*)$/

/** Groups raw AI text into paragraph / bullet / numbered blocks (no HTML injection). */
function parseMessageBlocks(text) {
  const lines = String(text)
    .replace(/\r\n?/g, '\n')
    .split('\n')
  const blocks = []
  let current = null
  const flush = () => {
    if (current && current.items.length) blocks.push(current)
    current = null
  }

  for (const raw of lines) {
    const indented = /^[ \t]+\S/.test(raw)
    const line = raw.trim()
    if (!line) {
      flush()
      continue
    }
    if (indented && current) {
      // Continuation of the previous paragraph / list item.
      const lastIndex = current.items.length - 1
      current.items[lastIndex] = `${current.items[lastIndex]}\n${line}`
      continue
    }
    const bullet = line.match(BULLET_RE)
    if (bullet) {
      if (!current || current.type !== 'ul') {
        flush()
        current = { type: 'ul', items: [] }
      }
      current.items.push(bullet[1].trim())
      continue
    }
    const numbered = line.match(NUMBERED_RE)
    if (numbered) {
      if (!current || current.type !== 'ol') {
        flush()
        current = { type: 'ol', items: [] }
      }
      current.items.push(numbered[1].trim())
      continue
    }
    if (current && current.type === 'p') {
      current.items.push(line)
    } else {
      flush()
      current = { type: 'p', items: [line] }
    }
  }
  flush()
  return blocks
}

/** Renders **bold** and `code` spans from the AI reply (no HTML injection). */
function renderInline(text, keyPrefix) {
  return String(text)
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    .map((part, idx) => {
      const key = `${keyPrefix}-${idx}`
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={key} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        )
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <code
            key={key}
            className="rounded border border-surface-border bg-surface-muted px-1 py-0.5 font-mono text-[0.92em]"
          >
            {part.slice(1, -1)}
          </code>
        )
      }
      return part
    })
}

/** Renders an AI reply with tidy paragraphs and bullet / numbered lists. */
function MessageContent({ text }) {
  return (
    <div className="space-y-1.5">
      {parseMessageBlocks(text).map((block, blockIdx) => {
        const key = `block-${blockIdx}`
        if (block.type === 'ul') {
          return (
            <ul key={key} className="list-disc space-y-1 pl-4 marker:text-brand/60">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="whitespace-pre-line break-words pl-0.5">
                  {renderInline(item, `${key}-${itemIdx}`)}
                </li>
              ))}
            </ul>
          )
        }
        if (block.type === 'ol') {
          return (
            <ol key={key} className="list-decimal space-y-1 pl-4 marker:text-brand/60">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="whitespace-pre-line break-words pl-0.5">
                  {renderInline(item, `${key}-${itemIdx}`)}
                </li>
              ))}
            </ol>
          )
        }
        const paragraph = block.items.join('\n')
        const isLead =
          block.items.length === 1 && paragraph.length <= 90 && paragraph.endsWith(':')
        const leadClass = isLead ? ' font-semibold' : ''
        return (
          <p key={key} className={`whitespace-pre-line break-words${leadClass}`}>
            {renderInline(paragraph, key)}
          </p>
        )
      })}
    </div>
  )
}

function AssistantAvatar() {
  return (
    <span className="w-6 h-6 rounded-full bg-brand-soft text-brand items-center justify-center shrink-0 flex mt-0.5">
      <Bot size={13} />
    </span>
  )
}

export default function AiGuideWidget() {
  const location = useLocation()
  const lang = useAppI18nStore((state) => state.lang)
  const copy = COPY[lang] || COPY.en

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(readStoredMessages)
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)
  const [status, setStatus] = useState(null)
  const [statusLoading, setStatusLoading] = useState(false)
  const [statusError, setStatusError] = useState(false)

  const inputRef = useRef(null)
  const scrollRef = useRef(null)
  const panelRef = useRef(null)
  const [pos, setPos] = useState(readStoredPos)
  const posRef = useRef(pos)
  const dragRef = useRef(null)

  useEffect(() => {
    posRef.current = pos
  }, [pos])

  // Keep the dragged panel inside the viewport when the window resizes or the panel opens.
  useEffect(() => {
    if (!open) return undefined
    const reclamp = () => {
      setPos((prev) => (prev ? clampPanelOffset(panelRef.current, prev.dx, prev.dy) : prev))
    }
    reclamp()
    window.addEventListener('resize', reclamp)
    return () => window.removeEventListener('resize', reclamp)
  }, [open])

  const loadStatus = useCallback(async () => {
    setStatusLoading(true)
    setStatusError(false)
    try {
      const res = await aiAPI.status()
      const data = res?.data || {}
      setStatus({ enabled: Boolean(data.enabled), quota: data.quota || null })
    } catch {
      setStatusError(true)
    } finally {
      setStatusLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!open || status || statusLoading) return
    loadStatus()
  }, [open, status, statusLoading, loadStatus])

  useEffect(() => {
    if (!open) return undefined
    const timer = setTimeout(() => inputRef.current?.focus(), 50)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const node = scrollRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [messages, open, sending])

  const quota = status?.quota
  const unlimited = Boolean(quota?.unlimited)
  const maxMessageLength = unlimited ? MAX_MESSAGE_LENGTH_POWER : MAX_MESSAGE_LENGTH
  const historyTurns = unlimited ? HISTORY_TURNS_POWER : HISTORY_TURNS
  const blockedReason = !status
    ? null
    : !status.enabled
      ? 'not_configured'
      : quota && quota.canUse === false
        ? quota.blockedReason || 'default'
        : null
  const blockedMessage = blockedReason ? copy.blocked[blockedReason] || copy.blocked.default : null
  const inputDisabled = sending || statusLoading || Boolean(blockedMessage)

  const sendMessage = async (rawText) => {
    const content = String(rawText ?? input).trim()
    if (!content || inputDisabled) return

    setError(null)
    setInput('')

    const userMessage = { role: 'user', content: content.slice(0, maxMessageLength) }
    const nextMessages = [...messages, userMessage]
    setMessages(nextMessages)
    storeMessages(nextMessages)
    setSending(true)

    try {
      const res = await aiAPI.chat({
        message: userMessage.content,
        history: messages.slice(-historyTurns),
        lang,
        page: location.pathname,
      })
      const data = res?.data || {}
      const reply = String(data.reply || '').trim()
      if (data.success === false || !reply) {
        throw new Error(data.message || copy.errorGeneric)
      }

      const withReply = [...nextMessages, { role: 'assistant', content: reply }]
      setMessages(withReply)
      storeMessages(withReply)
      if (data.quota) {
        setStatus((prev) => (prev ? { ...prev, quota: data.quota } : prev))
      }
    } catch (err) {
      const serverMessage = err?.response?.data?.message || err?.response?.data?.error
      const timedOut = err?.code === 'ECONNABORTED' || err?.code === 'ETIMEDOUT'
      setError(serverMessage || (timedOut ? copy.errorTimeout : copy.errorGeneric))
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    sendMessage()
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendMessage()
    }
  }

  const handleReset = () => {
    setMessages([])
    setError(null)
    storeMessages([])
  }

  const handlePanelKeyDown = (event) => {
    if (event.key === 'Escape') setOpen(false)
  }

  const startDrag = (event) => {
    if (typeof event.button === 'number' && event.button !== 0) return
    if (event.target.closest('button')) return
    const panel = panelRef.current
    if (!panel) return
    event.preventDefault()
    const startPos = posRef.current || { dx: 0, dy: 0 }
    dragRef.current = { startX: event.clientX, startY: event.clientY, base: startPos }

    const onMove = (moveEvent) => {
      const drag = dragRef.current
      if (!drag) return
      const next = clampPanelOffset(
        panelRef.current,
        drag.base.dx + (moveEvent.clientX - drag.startX),
        drag.base.dy + (moveEvent.clientY - drag.startY)
      )
      posRef.current = next
      setPos(next)
    }
    const onEnd = () => {
      dragRef.current = null
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      saveStoredPos(posRef.current)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
  }

  const resetPosition = () => {
    dragRef.current = null
    posRef.current = null
    setPos(null)
    saveStoredPos(null)
  }

  return (
    <div
      className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-[60] flex flex-col items-end gap-2 print:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      onKeyDown={handlePanelKeyDown}
    >
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={copy.title}
          style={pos ? { transform: `translate(${pos.dx}px, ${pos.dy}px)` } : undefined}
          className="flex flex-col w-[calc(100vw-1.5rem)] sm:w-[23rem] lg:w-[24rem] h-[min(74dvh,34rem)] sm:h-[min(70dvh,31rem)] max-h-[calc(100dvh-5rem)] rounded-xl border border-surface-border bg-white shadow-2xl overflow-hidden"
        >
          <div
            onPointerDown={startDrag}
            onDoubleClick={resetPosition}
            title={copy.dragHint}
            className="flex items-center gap-2.5 px-3.5 py-3 bg-brand-hero text-white shrink-0 cursor-grab active:cursor-grabbing select-none touch-none"
          >
            <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
              <Bot size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-sans text-[0.9375rem] sm:text-base font-semibold leading-tight truncate">
                {copy.title}
              </p>
              <p className="font-sans text-[0.6875rem] sm:text-xs leading-snug text-white/65 truncate">
                {copy.subtitle}
              </p>
            </div>
            <GripHorizontal size={16} className="shrink-0 text-white/40" aria-hidden="true" />
            <button
              type="button"
              onClick={handleReset}
              title={copy.reset}
              aria-label={copy.reset}
              className="w-8 h-8 rounded-md flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white shrink-0"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              title={copy.launcherClose}
              aria-label={copy.launcherClose}
              className="w-8 h-8 rounded-md flex items-center justify-center text-white/70 hover:bg-white/10 hover:text-white shrink-0"
            >
              <X size={15} />
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 space-y-3 bg-surface-muted"
          >
            <div className="flex gap-2">
              <AssistantAvatar />
              <div className="min-w-0 max-w-[calc(100%-2rem)] rounded-xl rounded-bl-sm border border-surface-border bg-white px-3 py-2 font-sans text-[13px] leading-[1.6] text-ink">
                <MessageContent text={copy.greeting} />
              </div>
            </div>

            {messages.map((m, idx) => (
              <div key={`${m.role}-${idx}`} className={m.role === 'user' ? 'flex justify-end' : 'flex gap-2'}>
                {m.role === 'assistant' && <AssistantAvatar />}
                {m.role === 'user' ? (
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl rounded-br-sm bg-brand px-3 py-2 font-sans text-[13px] leading-[1.6] text-white">
                    {m.content}
                  </p>
                ) : (
                  <div className="min-w-0 max-w-[calc(100%-2rem)] break-words rounded-xl rounded-bl-sm border border-surface-border bg-white px-3 py-2 font-sans text-[13px] leading-[1.6] text-ink">
                    <MessageContent text={m.content} />
                  </div>
                )}
              </div>
            ))}

            {messages.length === 0 && !blockedMessage && !statusError && (
              <div className="space-y-1.5 pt-1">
                {copy.templates.map((question) => (
                  <button
                    key={question}
                    type="button"
                    disabled={inputDisabled}
                    onClick={() => sendMessage(question)}
                    className="w-full text-left font-sans text-[13px] leading-snug px-3 py-2.5 rounded-lg border border-surface-border bg-white text-ink hover:border-brand hover:text-brand-ink transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {question}
                  </button>
                ))}
              </div>
            )}

            {sending && (
              <div className="flex items-center gap-2 font-sans text-xs leading-none text-ink-muted">
                <Loader2 size={13} className="animate-spin" />
                {copy.thinking}
              </div>
            )}
          </div>

          {(error || blockedMessage || statusError) && (
            <div
              role="alert"
              className="px-3.5 py-2.5 border-t border-surface-border bg-[#FEF2F2] text-[#B91C1C] font-sans text-xs leading-snug shrink-0"
            >
              {error || blockedMessage || copy.statusError}
              {statusError && !error && !blockedMessage && (
                <button type="button" onClick={loadStatus} className="ml-2 underline font-medium">
                  {copy.retry}
                </button>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 px-3.5 py-3 border-t border-surface-border bg-white shrink-0"
          >
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={blockedMessage ? copy.blockedTitle : copy.placeholder}
              disabled={inputDisabled}
              maxLength={maxMessageLength}
              aria-label={copy.placeholder}
              className="flex-1 resize-none max-h-24 min-h-[2.5rem] px-3 py-2 font-sans text-[13px] leading-[1.5] bg-white border border-surface-border rounded-lg focus:ring-1 focus:ring-brand focus:border-brand outline-none text-ink placeholder-ink-subtle disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={inputDisabled || !input.trim()}
              title={copy.send}
              aria-label={copy.send}
              className="w-10 h-10 rounded-lg bg-brand text-white flex items-center justify-center hover:bg-brand-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>

          {quota && status?.enabled && (unlimited || typeof quota.remaining === 'number') && (
            <p className="px-3.5 pb-2.5 font-sans text-[11px] leading-none text-ink-subtle bg-white shrink-0">
              {unlimited ? copy.quotaUnlimited : copy.quotaLeft(quota.remaining, quota.dailyLimit)}
            </p>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? copy.launcherClose : copy.launcherOpen}
        aria-expanded={open}
        title={open ? copy.launcherClose : copy.launcherOpen}
        className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-brand text-white shadow-xl shadow-brand/30 flex items-center justify-center hover:bg-brand-hover transition-colors focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2"
      >
        {open ? <X size={20} /> : <Sparkles size={19} />}
      </button>
    </div>
  )
}

