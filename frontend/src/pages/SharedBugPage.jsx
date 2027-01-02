import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  AlertTriangle,
  Clock,
  Image as ImageIcon,
  Bug,
  CheckCircle2,
  Check,
  Eye,
  Download,
} from 'lucide-react'
import SeverityBadge from '../components/SeverityBadge'
import AttachmentPreviewModal from '../components/AttachmentPreviewModal'
import { attachmentIconMeta, formatFileSize, isImageMime } from '../utils/attachments'

const API_BASE = '/api'

/** Remember the developer name between visits so they do not retype it for every bug. */
const DEVELOPER_NAME_KEY = 'sharedBug.developerName'

/** Mirrors the backend validators in issueShareService.js. */
const DEVELOPER_NAME_MIN = 2
const DEVELOPER_NAME_MAX = 80
const RESOLUTION_NOTE_MAX = 1000

function readStoredName() {
  try {
    return localStorage.getItem(DEVELOPER_NAME_KEY) || ''
  } catch {
    return ''
  }
}

export default function SharedBugPage() {
  const { token } = useParams()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [issue, setIssue] = useState(null)
  const [shareMeta, setShareMeta] = useState(null)
  const [lightbox, setLightbox] = useState(null)
  const [docPreview, setDocPreview] = useState(null)
  const [developerName, setDeveloperName] = useState(readStoredName)
  const [resolutionNote, setResolutionNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resolveError, setResolveError] = useState(null)
  const [resolveNotice, setResolveNotice] = useState(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${API_BASE}/public/shared-bugs/${encodeURIComponent(token)}`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(
            data.message || (res.status === 410 ? 'This share link has expired' : 'Share link not found')
          )
        }
        if (!cancelled) {
          setIssue(data.issue)
          setShareMeta(data.share)
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load shared bug')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  const screenshots = (issue?.failedSteps || []).filter((s) => s.screenshot?.url)
  const isResolved = issue?.status === 'RESOLVED'
  const isClosed = issue?.status === 'CLOSED'

  /**
   * CR2: a developer with the share link only sends their name + optional note.
   * Title/description stay QA-only (the backend whitelists the payload too).
   */
  const handleResolve = async (e) => {
    e.preventDefault()
    const name = developerName.trim()
    if (name.length < DEVELOPER_NAME_MIN) {
      setResolveError(`Nama developer minimal ${DEVELOPER_NAME_MIN} karakter`)
      return
    }
    setSubmitting(true)
    setResolveError(null)
    setResolveNotice(null)
    try {
      const res = await fetch(
        `${API_BASE}/public/shared-bugs/${encodeURIComponent(token)}/resolve`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ developerName: name, resolutionNote: resolutionNote.trim() }),
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        const fallback =
          res.status === 410
            ? 'Link share sudah kedaluwarsa — minta link baru ke QA'
            : res.status === 409
              ? 'Bug ini sudah ditutup oleh QA'
              : res.status === 429
                ? 'Terlalu banyak percobaan, coba lagi nanti'
                : 'Gagal menandai bug sebagai solved'
        throw new Error(data.message || fallback)
      }
      // Keep the rest of the page intact, only refresh the resolution fields returned by the API.
      setIssue((prev) => ({ ...prev, ...(data.issue || {}) }))
      setResolveNotice(data.message || 'Bug ditandai sudah diperbaiki. Terima kasih!')
      try {
        localStorage.setItem(DEVELOPER_NAME_KEY, name)
      } catch {
        /* storage disabled — name just is not remembered */
      }
    } catch (err) {
      setResolveError(err.message || 'Gagal menandai bug sebagai solved')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-surface-muted text-ink">
      <header className="border-b border-surface-border bg-surface/90 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-2 min-w-0">
          <Link to="/" className="font-semibold text-brand hover:text-brand-hover hover:underline">
            Test Sambil Ngopi
          </Link>
          <span className="text-xs text-ink-muted">Shared bug · developer view</span>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {loading && (
          <div className="flex justify-center py-20">
            <div className="w-10 h-10 rounded-full border-2 border-surface-border border-t-brand animate-spin" />
          </div>
        )}

        {!loading && error && (
          <div className="linear-card p-5">
            <p className="text-red-700 font-medium">{error}</p>
            <p className="text-sm text-ink-muted mt-2">
              Minta link baru ke QA, atau{' '}
              <Link to="/login" className="text-brand hover:underline">
                login
              </Link>{' '}
              untuk melihat bugs Anda.
            </p>
          </div>
        )}

        {!loading && issue && (
          <div className="space-y-4">
            <div className="linear-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand flex items-center gap-1.5 mb-1">
                    <Bug size={14} /> Bug report
                  </p>
                  <h1 className="text-xl font-bold text-ink">{issue.title}</h1>
                  {shareMeta?.expiresAt && (
                    <p className="text-xs text-ink-subtle mt-1 flex items-center gap-1">
                      <Clock size={12} />
                      Link expires {new Date(shareMeta.expiresAt).toLocaleString()}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <SeverityBadge severity={issue.severity} className="text-[11px] px-2 py-0.5" />
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                      isResolved
                        ? 'bg-[#ECFDF5] text-[#065F46] border-[#10B981]/45'
                        : 'bg-surface-muted text-ink-muted border-surface-border'
                    }`}
                  >
                    {isResolved ? 'Solved' : issue.status?.replace('_', ' ')}
                  </span>
                  <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                    issue.source === 'MANUAL'
                      ? 'bg-brand-soft text-brand-ink border-brand/20'
                      : 'bg-accent-soft text-accent-ink border-accent/20'
                  }`}>
                    {issue.source === 'MANUAL' ? 'Manual' : 'Auto dari Run'}
                  </span>
                </div>
              </div>

              {issue.description && (
                <div className="rounded-lg bg-surface-muted border border-surface-border p-3 text-sm text-ink whitespace-pre-wrap">
                  {issue.description}
                </div>
              )}

              <dl className="mt-4 grid sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-ink-subtle">Case</dt>
                  <dd className="font-medium text-ink">{issue.scenario?.name || '—'}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-subtle">Step</dt>
                  <dd className="font-medium text-ink">
                    {issue.stepNumber != null ? `#${issue.stepNumber}` : '—'}
                  </dd>
                </div>
                {issue.scenario?.url && (
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-ink-subtle">URL target</dt>
                    <dd className="font-mono text-xs text-ink-muted break-all">{issue.scenario.url}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-ink-subtle">Dibuat</dt>
                  <dd className="text-ink">{issue.createdAt ? new Date(issue.createdAt).toLocaleString() : '—'}</dd>
                </div>
                {issue.execution && (
                  <div>
                    <dt className="text-xs text-ink-subtle">Run terkait</dt>
                    <dd className="text-ink">
                      {issue.execution.status}
                      {issue.execution.browser ? ` · ${issue.execution.browser}` : ''}
                      {issue.execution.duration != null
                        ? ` · ${(issue.execution.duration / 1000).toFixed(1)}s`
                        : ''}
                    </dd>
                  </div>
                )}
              </dl>

              {issue.execution?.errorMessage && (
                <div className="mt-4 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800 break-words">
                  <p className="text-xs font-bold uppercase text-red-700 mb-1">Error run</p>
                  {issue.execution.errorMessage}
                </div>
              )}
            </div>

            {isResolved ? (
              <div className="rounded-lg border border-[#10B981]/45 bg-[#ECFDF5] p-5">
                <p className="flex items-center gap-2 text-sm font-bold text-[#065F46]">
                  <CheckCircle2 size={18} /> Bug ini sudah ditandai Solved
                </p>
                <p className="mt-1 text-sm text-[#065F46]">
                  oleh <strong>{issue.resolvedByName || developerName || 'developer'}</strong>
                  {issue.resolvedAt
                    ? ` · ${new Date(issue.resolvedAt).toLocaleString('id-ID')}`
                    : ''}
                </p>
                {issue.resolvedNote ? (
                  <p className="mt-3 rounded-lg border border-[#10B981]/30 bg-surface p-3 text-sm text-ink whitespace-pre-wrap break-words">
                    {issue.resolvedNote}
                  </p>
                ) : null}
                <p className="mt-3 text-xs text-[#065F46]/90">
                  {resolveNotice ||
                    'Terima kasih! QA akan memverifikasi perbaikannya lalu menutup bug ini.'}
                </p>
              </div>
            ) : isClosed ? (
              <div className="linear-card p-5 text-sm text-ink-muted">
                <p className="font-semibold text-ink">Bug ini sudah ditutup oleh QA</p>
                <p className="mt-1">
                  Tidak ada yang perlu ditandai lagi. Kalau bug-nya masih muncul, minta QA membuka
                  kembali bug ini.
                </p>
              </div>
            ) : (
              <form onSubmit={handleResolve} className="linear-card p-5">
                <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-brand" /> Selesaikan bug ini
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Sudah kamu perbaiki? Tulis nama kamu lalu tandai bug ini Solved supaya QA bisa
                  memverifikasi. Judul dan deskripsi bug hanya bisa diubah oleh QA.
                </p>

                <div className="mt-4 space-y-3">
                  <label className="block text-xs font-medium text-ink-muted">
                    Nama developer <span className="text-red-600">*</span>
                    <input
                      value={developerName}
                      onChange={(e) => setDeveloperName(e.target.value)}
                      minLength={DEVELOPER_NAME_MIN}
                      maxLength={DEVELOPER_NAME_MAX}
                      disabled={submitting}
                      required
                      autoComplete="name"
                      placeholder="mis. Budi Santoso"
                      className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                    />
                  </label>
                  <label className="block text-xs font-medium text-ink-muted">
                    Catatan perbaikan (opsional)
                    <textarea
                      value={resolutionNote}
                      onChange={(e) => setResolutionNote(e.target.value)}
                      maxLength={RESOLUTION_NOTE_MAX}
                      rows={3}
                      disabled={submitting}
                      placeholder="Mis. sudah diperbaiki di branch fix/checkout-timeout"
                      className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                    />
                    <span className="mt-1 block text-[11px] text-ink-subtle">
                      {resolutionNote.trim().length}/{RESOLUTION_NOTE_MAX} karakter
                    </span>
                  </label>
                </div>

                {resolveError ? (
                  <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                    {resolveError}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-4 w-full min-h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-4 py-2.5 disabled:opacity-50 shadow-sm shadow-brand/20 transition-colors"
                >
                  <Check size={16} />
                  {submitting ? 'Menyimpan…' : 'Tandai Solved'}
                </button>
              </form>
            )}

            {(issue.attachments || []).length > 0 && (
              <div className="linear-card p-5">
                <h2 className="text-sm font-semibold text-ink flex items-center gap-2 mb-3">
                  <ImageIcon size={16} className="text-brand" />
                  Attachment dari QA
                  <span className="text-xs font-medium text-ink-subtle">({issue.attachments.length})</span>
                </h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  {issue.attachments.map((a) => {
                    if (isImageMime(a.mimeType)) {
                      return (
                        <button
                          key={a.id}
                          type="button"
                          className="rounded-lg border border-surface-border overflow-hidden bg-surface-muted text-left"
                          onClick={() => setLightbox(a.url)}
                        >
                          <img
                            src={a.url}
                            alt={a.originalName}
                            className="w-full max-h-56 object-contain object-top bg-surface"
                          />
                          <p className="px-2 py-1.5 text-[11px] text-ink-muted truncate">
                            {a.originalName}
                          </p>
                        </button>
                      )
                    }
                    const meta = attachmentIconMeta(a.mimeType, a.originalName)
                    return (
                      <div
                        key={a.id}
                        className="rounded-lg border border-surface-border p-3 flex items-center gap-3"
                      >
                        <span className="w-10 h-10 rounded-lg bg-surface-muted flex items-center justify-center shrink-0">
                          <meta.Icon size={18} className={meta.tone} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className="text-sm font-medium text-ink truncate"
                            title={a.originalName}
                          >
                            {a.originalName}
                          </p>
                          <p className="text-[11px] text-ink-subtle">
                            {meta.label}
                            {a.size ? ` · ${formatFileSize(a.size)}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setDocPreview(a)}
                            aria-label={`Lihat ${a.originalName}`}
                            title="Lihat"
                            className="inline-flex items-center gap-1 min-h-9 px-2.5 rounded-lg border border-surface-border text-xs font-medium text-brand hover:bg-surface-muted"
                          >
                            <Eye size={14} /> Lihat
                          </button>
                          <a
                            href={a.url}
                            download={a.originalName}
                            aria-label={`Unduh ${a.originalName}`}
                            title="Unduh"
                            className="inline-flex items-center gap-1 min-h-9 px-2.5 rounded-lg border border-surface-border text-xs font-medium text-brand hover:bg-surface-muted"
                          >
                            <Download size={14} /> Unduh
                          </a>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="linear-card p-5">
              <h2 className="text-sm font-semibold text-ink flex items-center gap-2 mb-3">
                <ImageIcon size={16} className="text-brand" />
                Screenshot step gagal
                {screenshots.length > 0 && (
                  <span className="text-xs font-medium text-ink-subtle">({screenshots.length})</span>
                )}
              </h2>

              {screenshots.length === 0 ? (
                <div className="rounded-lg border border-dashed border-surface-border bg-surface-muted p-6 text-center text-sm text-ink-muted">
                  <AlertTriangle size={18} className="inline text-brand mb-1" />
                  <p>Tidak ada screenshot untuk bug ini.</p>
                  <p className="text-xs mt-1">
                    Screenshot muncul jika bug terhubung ke Run yang gagal (source Auto).
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {screenshots.map((step) => (
                    <div key={step.id} className="rounded-lg border border-surface-border overflow-hidden">
                      <div className="px-3 py-2 bg-surface-muted border-b border-surface-border flex flex-wrap gap-2 text-xs">
                        <span className="font-semibold text-ink">
                          Step {step.stepNumber ?? '?'} · {step.type || 'ACTION'}
                        </span>
                        {step.description && (
                          <span className="text-ink-muted">{step.description}</span>
                        )}
                      </div>
                      {step.errorMessage && (
                        <p className="px-3 py-2 text-xs text-red-700 bg-red-50 border-b border-red-100 break-words line-clamp-3">
                          {step.errorMessage}
                        </p>
                      )}
                      <button
                        type="button"
                        className="block w-full bg-surface-muted"
                        onClick={() => setLightbox(step.screenshot.url)}
                        title="Perbesar gambar"
                      >
                        <img
                          src={step.screenshot.url}
                          alt={`Screenshot step ${step.stepNumber}`}
                          className="w-full max-h-[420px] object-contain object-top"
                        />
                      </button>
                      {step.selector && (
                        <p className="px-3 py-2 text-[11px] font-mono text-ink-subtle break-all border-t border-surface-border">
                          selector: {step.selector}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {(issue.failedSteps || []).filter((s) => !s.screenshot?.url).length > 0 && (
              <div className="linear-card p-5">
                <h2 className="text-sm font-semibold text-ink mb-2">Step gagal lain</h2>
                <ul className="space-y-2">
                  {issue.failedSteps
                    .filter((s) => !s.screenshot?.url)
                    .map((step) => (
                      <li key={step.id} className="text-sm border border-surface-border rounded-lg p-3">
                        <p className="font-medium text-ink">
                          Step {step.stepNumber ?? '?'} · {step.type}
                          {step.description ? ` — ${step.description}` : ''}
                        </p>
                        {step.errorMessage && (
                          <p className="text-xs text-red-700 mt-1 break-words">{step.errorMessage}</p>
                        )}
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </main>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <img
            src={lightbox}
            alt="Screenshot besar"
            className="max-w-full max-h-[92vh] rounded shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <AttachmentPreviewModal attachment={docPreview} onClose={() => setDocPreview(null)} />
    </div>
  )
}
