import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Archive, X, Link2, Paperclip } from 'lucide-react'
import toast from 'react-hot-toast'
import { issueAPI } from '../../services/api'
import IssueAttachmentThumbs from './IssueAttachmentThumbs'
import { ISSUE_STATUSES } from '../../constants/issueStatus'
import { SEVERITY_LEVELS, severitySelectClass } from '../../constants/severity'
import { issueKey } from '../../utils/issueBoard'

/**
 * Bug detail drawer (Jira-style): edit status/severity/assignee/labels,
 * manage attachments and share the bug. VIEWER gets a read-only view.
 */
export default function IssueDetailModal({
  issueId,
  open,
  canWrite,
  assignees = [],
  onClose,
  onChanged,
  onShare,
}) {
  const navigate = useNavigate()
  const [issue, setIssue] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [tagsText, setTagsText] = useState('')
  const [previewUrl, setPreviewUrl] = useState(null)

  useEffect(() => {
    if (!open || !issueId) {
      setIssue(null)
      setTagsText('')
      setPreviewUrl(null)
      return
    }
    let cancelled = false
    const run = async () => {
      try {
        setLoading(true)
        const res = await issueAPI.getById(issueId)
        if (cancelled) return
        const data = res.data.issue
        setIssue(data)
        setTagsText((data?.tags || []).join(', '))
      } catch (err) {
        if (!cancelled) toast.error(err.response?.data?.message || 'Gagal memuat detail bug')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [open, issueId])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (previewUrl) setPreviewUrl(null)
      else onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, previewUrl])

  const patch = async (data, message) => {
    if (!issue) return
    try {
      setSaving(true)
      const res = await issueAPI.update(issue.id, data)
      const updated = res.data?.issue
      if (updated) setIssue(updated)
      toast.success(message || 'Bug diperbarui')
      onChanged?.(updated)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui bug')
    } finally {
      setSaving(false)
    }
  }

  const handleTagsSubmit = async (e) => {
    e.preventDefault()
    await patch({ tags: tagsText }, 'Label diperbarui')
  }

  const handleUpload = async (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (!issue || files.length === 0) return
    try {
      setSaving(true)
      await issueAPI.uploadAttachments(issue.id, files)
      const res = await issueAPI.getById(issue.id)
      setIssue(res.data.issue)
      toast.success('Attachment ditambahkan')
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal upload')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAttachment = async (attachmentId) => {
    if (!issue) return
    try {
      await issueAPI.deleteAttachment(issue.id, attachmentId)
      setIssue((prev) => ({
        ...prev,
        attachments: (prev?.attachments || []).filter((a) => a.id !== attachmentId),
      }))
      toast.success('Attachment dihapus')
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal hapus attachment')
    }
  }

  if (!open) return null

  const key = issueKey(issue)
  const scenario = issue?.scenario || issue?.execution?.scenario || null
  const disabled = !canWrite || saving

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Detail bug"
    >
      <aside
        className="h-full w-full max-w-xl bg-surface border-l border-surface-border overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 px-4 py-3 border-b border-surface-border bg-surface">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-bold tracking-wide text-ink-subtle">{key || 'BUG'}</span>
            {issue ? (
              <span
                className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                  issue.source === 'MANUAL'
                    ? 'bg-brand-soft text-brand-ink'
                    : 'bg-accent-soft text-accent-ink'
                }`}
              >
                {issue.source === 'MANUAL' ? 'Manual' : 'Auto'}
              </span>
            ) : null}
            {issue?.archivedAt ? (
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted">
                Arsip
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail bug"
            className="inline-flex items-center justify-center min-h-9 min-w-9 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X size={16} />
          </button>
        </header>

        {loading && !issue ? (
          <p className="text-sm text-ink-muted py-10 text-center">Memuat…</p>
        ) : !issue ? (
          <p className="text-sm text-ink-muted py-10 text-center">Bug tidak ditemukan.</p>
        ) : (
          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-lg font-bold text-ink leading-snug break-words">{issue.title}</h2>
              <p className="mt-1 text-xs text-ink-subtle">
                {scenario?.name || 'Tanpa skenario'}
                {issue.stepNumber != null ? ` · Step ${issue.stepNumber}` : ''}
              </p>
              <p className="mt-1 text-[11px] text-ink-subtle">
                Dibuat {new Date(issue.createdAt).toLocaleString()}
                {issue.updatedAt
                  ? ` · Diperbarui ${new Date(issue.updatedAt).toLocaleString()}`
                  : ''}
                {issue.archivedAt
                  ? ` · Diarsipkan ${new Date(issue.archivedAt).toLocaleString()}`
                  : ''}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-ink-muted">
                Status
                <select
                  value={issue.status}
                  disabled={disabled}
                  onChange={(e) => patch({ status: e.target.value }, 'Status diperbarui')}
                  className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                >
                  {ISSUE_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-ink-muted">
                Severity
                <select
                  value={issue.severity}
                  disabled={disabled}
                  onChange={(e) => patch({ severity: e.target.value }, 'Severity diperbarui')}
                  className={`mt-1 w-full min-h-10 rounded-lg border px-2.5 py-2 text-sm font-semibold disabled:opacity-60 ${severitySelectClass(issue.severity)}`}
                >
                  {SEVERITY_LEVELS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-ink-muted">
                Assignee
                <select
                  value={issue.assignee?.id || ''}
                  disabled={disabled}
                  onChange={(e) => patch({ assigneeId: e.target.value || null }, 'Assignee diperbarui')}
                  className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                >
                  <option value="">Unassigned</option>
                  {assignees.map((u) => (
                    <option key={u.id} value={u.id}>{u.name || u.email}</option>
                  ))}
                </select>
              </label>
              <form onSubmit={handleTagsSubmit} className="block text-xs font-medium text-ink-muted">
                Label (pisahkan dengan koma, maks 5)
                <div className="mt-1 flex gap-2">
                  <input
                    value={tagsText}
                    disabled={disabled}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="checkout, mobile"
                    className="w-full min-w-0 min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                  />
                  {canWrite ? (
                    <button
                      type="submit"
                      disabled={disabled}
                      className="min-h-10 px-3 rounded-lg text-xs font-semibold border border-surface-border bg-surface text-ink hover:bg-surface-muted disabled:opacity-60"
                    >
                      Simpan
                    </button>
                  ) : null}
                </div>
              </form>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                Deskripsi
              </h3>
              <p className="mt-1.5 text-sm text-ink whitespace-pre-wrap break-words">
                {issue.description || '—'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {scenario?.id ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.()
                    navigate(`/scenarios/${scenario.id}`)
                  }}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-surface-border bg-surface text-ink hover:bg-surface-muted"
                >
                  Buka skenario →
                </button>
              ) : null}
              {canWrite ? (
                <button
                  type="button"
                  onClick={() => onShare?.(issue.id)}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-brand/25 bg-brand-soft text-brand-ink hover:bg-brand/15"
                >
                  <Link2 size={14} /> Share
                </button>
              ) : null}
              {canWrite && issue.archivedAt ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => patch({ archived: false }, 'Arsip dibatalkan')}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-surface-border bg-surface text-ink hover:bg-surface-muted disabled:opacity-60"
                >
                  <Archive size={14} /> Batalkan arsip
                </button>
              ) : null}
              {canWrite && !issue.archivedAt && issue.status === 'CLOSED' ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => patch({ archived: true }, 'Bug diarsipkan')}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-surface-border bg-surface text-ink hover:bg-surface-muted disabled:opacity-60"
                >
                  <Archive size={14} /> Arsipkan
                </button>
              ) : null}
              {canWrite ? (
                <label className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-surface-border bg-surface text-ink hover:bg-surface-muted cursor-pointer">
                  <Paperclip size={14} /> Tambah lampiran
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                    multiple
                    className="hidden"
                    onChange={handleUpload}
                  />
                </label>
              ) : null}
            </div>

            <div>
              <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                Lampiran ({issue.attachments?.length || 0})
              </h3>
              {(issue.attachments || []).length === 0 ? (
                <p className="mt-1 text-xs text-ink-subtle">Belum ada lampiran.</p>
              ) : (
                <IssueAttachmentThumbs
                  attachments={issue.attachments}
                  onPreview={setPreviewUrl}
                  onDelete={canWrite ? handleDeleteAttachment : undefined}
                />
              )}
            </div>
          </div>
        )}

        {previewUrl ? (
          <div
            className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
            onClick={(e) => {
              e.stopPropagation()
              setPreviewUrl(null)
            }}
          >
            <img
              src={previewUrl}
              alt="Attachment"
              className="max-w-full max-h-[92vh] rounded shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        ) : null}
      </aside>
    </div>
  )
}
