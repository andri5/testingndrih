import { useEffect, useState } from 'react'
import {
  X,
  Bug,
  ClipboardList,
  CalendarClock,
  User,
  Clock,
  Paperclip,
  Download,
  Eye,
} from 'lucide-react'
import { taskPriorityMeta, taskStatusMeta } from '../../constants/taskStatus'
import { issueStatusMeta } from '../../constants/issueStatus'
import { taskKey } from '../../utils/taskBoard'
import { issueKey } from '../../utils/issueBoard'
import { attachmentIconMeta, formatFileSize, isImageMime } from '../../utils/attachments'
import AttachmentPreviewModal from '../AttachmentPreviewModal'

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

/**
 * Read-only task detail drawer for the public shared board.
 * Renders the task object already fetched by GET /api/public/shared-projects/:token —
 * no auth, no API calls, no editing controls.
 */
export default function SharedTaskDetailDrawer({ task, open, onClose }) {
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open || !task) return null

  const key = taskKey(task)
  const status = taskStatusMeta(task.status)
  const priority = taskPriorityMeta(task.priority)
  const tags = Array.isArray(task.tags) ? task.tags : []
  const linkedBug = task.issue ? issueKey(task.issue) : null
  const assigneeName = task.assignee?.name || null

  // Documents come from the linked test case and the linked bug (case-level files only).
  const attachments = [
    ...(Array.isArray(task.scenario?.attachments) ? task.scenario.attachments : []).map((a) => ({
      ...a,
      source: 'Test case',
    })),
    ...(Array.isArray(task.issue?.attachments) ? task.issue.attachments : []).map((a) => ({
      ...a,
      source: linkedBug ? `Bug ${linkedBug}` : 'Bug',
    })),
  ]

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex justify-end bg-black/50"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-label="Detail task"
      >
        <aside
          className="h-full w-full max-w-xl bg-surface border-l border-surface-border overflow-y-auto shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <header className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3 border-b border-surface-border bg-surface">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold tracking-wide text-ink-subtle">
                {key || 'TASK'}
              </span>
              <span
                className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${priority.badgeClass}`}
              >
                {priority.label}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup detail task"
              className="inline-flex items-center justify-center min-h-9 min-w-9 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
            >
              <X size={16} />
            </button>
          </header>

          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-ink leading-snug break-words">{task.title}</h2>
              <p className="mt-1 text-[11px] text-ink-subtle flex items-center gap-1">
                <Clock size={11} /> Dibuat {formatDateTime(task.createdAt)}
              </p>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs text-ink-subtle">Status</dt>
                <dd className="mt-1">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded border ${status.badgeClass}`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${status.dotClass}`} aria-hidden />
                    {status.label}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-subtle">Priority</dt>
                <dd className="mt-1">
                  <span
                    className={`inline-flex items-center text-xs font-semibold px-2 py-0.5 rounded border ${priority.badgeClass}`}
                  >
                    {priority.label}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-subtle flex items-center gap-1">
                  <User size={11} /> Assignee
                </dt>
                <dd className="mt-1 font-medium text-ink">{assigneeName || 'Unassigned'}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-subtle flex items-center gap-1">
                  <CalendarClock size={11} /> Due date
                </dt>
                <dd className="mt-1 font-medium text-ink">{formatDate(task.dueDate)}</dd>
              </div>
            </dl>

            {tags.length > 0 ? (
              <div>
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                  Label
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[11px] px-2 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div>
              <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                Deskripsi
              </h3>
              {task.description ? (
                <p className="mt-1.5 text-sm text-ink whitespace-pre-wrap break-words">
                  {task.description}
                </p>
              ) : (
                <p className="mt-1.5 text-sm text-ink-muted">Tidak ada deskripsi.</p>
              )}
            </div>

            {attachments.length > 0 ? (
              <div>
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide flex items-center gap-1">
                  <Paperclip size={12} /> Lampiran ({attachments.length})
                </h3>
                <ul className="mt-1.5 space-y-2">
                  {attachments.map((a) => {
                    const meta = attachmentIconMeta(a.mimeType, a.originalName)
                    return (
                      <li
                        key={`${a.source}-${a.id}`}
                        className="flex items-center gap-3 rounded-xl border border-surface-border bg-surface-muted/40 p-2.5"
                      >
                        {isImageMime(a.mimeType) ? (
                          <button
                            type="button"
                            onClick={() => setPreview(a)}
                            className="shrink-0"
                            title="Lihat gambar"
                            aria-label={`Lihat ${a.originalName}`}
                          >
                            <img
                              src={a.url}
                              alt={a.originalName}
                              className="w-10 h-10 rounded-lg object-cover border border-surface-border bg-white"
                            />
                          </button>
                        ) : (
                          <span className="w-10 h-10 rounded-lg bg-white border border-surface-border flex items-center justify-center shrink-0">
                            <meta.Icon size={18} className={meta.tone} />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-ink truncate" title={a.originalName}>
                            {a.originalName}
                          </p>
                          <p className="text-[11px] text-ink-subtle truncate">
                            {meta.label}
                            {a.size ? ` · ${formatFileSize(a.size)}` : ''} · {a.source}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreview(a)}
                            title="Lihat"
                            aria-label={`Lihat ${a.originalName}`}
                            className="inline-flex items-center justify-center min-h-8 min-w-8 p-1.5 rounded-lg border border-surface-border bg-surface text-brand hover:bg-brand-soft"
                          >
                            <Eye size={14} />
                          </button>
                          <a
                            href={a.url}
                            download={a.originalName}
                            title="Unduh"
                            aria-label={`Unduh ${a.originalName}`}
                            className="inline-flex items-center justify-center min-h-8 min-w-8 p-1.5 rounded-lg border border-surface-border bg-surface text-brand hover:bg-brand-soft"
                          >
                            <Download size={14} />
                          </a>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ) : null}


            {task.scenario || task.issue ? (
              <div>
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                  Terkait
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {task.scenario ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border border-brand/25 bg-brand-soft text-brand-ink">
                      <ClipboardList size={14} /> {task.scenario.name}
                    </span>
                  ) : null}
                  {task.issue ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-lg border border-surface-border bg-surface-muted text-ink-muted">
                      <Bug size={14} /> {linkedBug}
                      {task.issue.title ? ` · ${task.issue.title}` : ''}
                    </span>
                  ) : null}
                </div>
                {task.issue ? (
                  <p className="mt-1.5 text-[11px] text-ink-subtle">
                    Status bug: {issueStatusMeta(task.issue.status).label}
                    {task.issue.severity ? ` · Severity ${task.issue.severity}` : ''}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <AttachmentPreviewModal attachment={preview} onClose={() => setPreview(null)} />
    </>
  )
}

