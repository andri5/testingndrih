import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Archive, X, Link2, Paperclip, Pencil, Check, CheckCircle2, SquareKanban } from 'lucide-react'
import toast from 'react-hot-toast'
import { issueAPI } from '../../services/api'
import IssueAttachmentThumbs from './IssueAttachmentThumbs'
import { ISSUE_STATUSES } from '../../constants/issueStatus'
import { SEVERITY_LEVELS, severitySelectClass } from '../../constants/severity'
import { issueKey } from '../../utils/issueBoard'
import { ATTACHMENT_ACCEPT } from '../../utils/attachments'

/** Keep in sync with backend issueService limits. */
const TITLE_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 5000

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
  onAddToBoard,
}) {
  const navigate = useNavigate()
  const [issue, setIssue] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [tagsText, setTagsText] = useState('')
  const [previewUrl, setPreviewUrl] = useState(null)
  const [editingDetails, setEditingDetails] = useState(false)
  const [titleText, setTitleText] = useState('')
  const [descriptionText, setDescriptionText] = useState('')

  useEffect(() => {
    if (!open || !issueId) {
      setIssue(null)
      setTagsText('')
      setPreviewUrl(null)
      setEditingDetails(false)
      setTitleText('')
      setDescriptionText('')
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
        setTitleText(data?.title || '')
        setDescriptionText(data?.description || '')
        setEditingDetails(false)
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
      else if (editingDetails) {
        // Esc backs out of the inline edit first instead of closing the whole drawer.
        setTitleText(issue?.title || '')
        setDescriptionText(issue?.description || '')
        setEditingDetails(false)
      } else onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, previewUrl, editingDetails, issue])

  /** Returns true when the PATCH succeeded (callers keep their edit form open on failure). */
  const patch = async (data, message) => {
    if (!issue) return false
    try {
      setSaving(true)
      const res = await issueAPI.update(issue.id, data)
      const updated = res.data?.issue
      if (updated) setIssue(updated)
      toast.success(message || 'Bug diperbarui')
      onChanged?.(updated)
      return true
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui bug')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleTagsSubmit = async (e) => {
    e.preventDefault()
    await patch({ tags: tagsText }, 'Label diperbarui')
  }

  const startEditDetails = () => {
    if (!issue) return
    setTitleText(issue.title || '')
    setDescriptionText(issue.description || '')
    setEditingDetails(true)
  }

  const cancelEditDetails = () => {
    setTitleText(issue?.title || '')
    setDescriptionText(issue?.description || '')
    setEditingDetails(false)
  }

  /** CR1: QA can fix a typo / clarify a bug title & description without leaving the drawer. */
  const handleDetailsSubmit = async (e) => {
    e.preventDefault()
    const title = titleText.trim()
    if (!title) {
      toast.error('Judul bug tidak boleh kosong')
      return
    }
    const ok = await patch(
      { title, description: descriptionText.trim() },
      'Judul & deskripsi diperbarui'
    )
    if (ok) setEditingDetails(false)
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
            {issue?.status === 'RESOLVED' ? (
              <span
                className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-[#10B981]/45 bg-[#ECFDF5] text-[#065F46]"
                title={
                  issue.resolvedByName
                    ? `Ditandai Solved oleh ${issue.resolvedByName}`
                    : 'Ditandai Solved oleh developer'
                }
              >
                Solved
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
              {editingDetails ? (
                <form onSubmit={handleDetailsSubmit} className="space-y-3">
                  <div>
                    <label
                      htmlFor="bug-edit-title"
                      className="block text-xs font-semibold text-ink-muted uppercase tracking-wide"
                    >
                      Judul bug
                    </label>
                    <input
                      id="bug-edit-title"
                      value={titleText}
                      maxLength={TITLE_MAX_LENGTH}
                      disabled={disabled}
                      onChange={(e) => setTitleText(e.target.value)}
                      placeholder="Ringkasan singkat masalahnya"
                      className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm font-semibold text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-60"
                    />
                    <p className="mt-1 text-[11px] text-ink-subtle">
                      {titleText.trim().length}/{TITLE_MAX_LENGTH} karakter · wajib diisi
                    </p>
                  </div>
                  <div>
                    <label
                      htmlFor="bug-edit-description"
                      className="block text-xs font-semibold text-ink-muted uppercase tracking-wide"
                    >
                      Deskripsi
                    </label>
                    <textarea
                      id="bug-edit-description"
                      value={descriptionText}
                      maxLength={DESCRIPTION_MAX_LENGTH}
                      rows={6}
                      disabled={disabled}
                      onChange={(e) => setDescriptionText(e.target.value)}
                      placeholder="Langkah reproduksi, hasil yang diharapkan vs aktual…"
                      className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-60"
                    />
                    <p className="mt-1 text-[11px] text-ink-subtle">
                      {descriptionText.trim().length}/{DESCRIPTION_MAX_LENGTH} karakter
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="submit"
                      disabled={disabled}
                      className="inline-flex items-center gap-1.5 min-h-10 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold px-3.5 py-2 disabled:opacity-60 transition-colors"
                    >
                      <Check size={14} /> Simpan
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditDetails}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-lg text-xs font-semibold border border-surface-border bg-surface text-ink hover:bg-surface-muted disabled:opacity-60"
                    >
                      <X size={14} /> Batal
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-bold text-ink leading-snug break-words">
                      {issue.title}
                    </h2>
                    {canWrite ? (
                      <button
                        type="button"
                        onClick={startEditDetails}
                        disabled={disabled}
                        aria-label="Edit judul dan deskripsi bug"
                        title="Edit judul & deskripsi"
                        className="inline-flex items-center gap-1.5 shrink-0 min-h-8 px-2.5 rounded-lg text-xs font-semibold border border-surface-border bg-surface text-ink hover:bg-surface-muted disabled:opacity-60"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                    ) : null}
                  </div>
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
                </>
              )}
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

            {issue.resolvedByName || issue.resolvedAt || issue.resolvedNote ? (
              <div className="rounded-lg border border-[#10B981]/45 bg-[#ECFDF5] p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#065F46]">
                  <CheckCircle2 size={14} /> Ditandai Solved oleh developer
                </p>
                <p className="mt-1 text-sm font-medium text-[#065F46]">
                  {issue.resolvedByName || 'Tanpa nama'}
                  {issue.resolvedAt
                    ? ` · ${new Date(issue.resolvedAt).toLocaleString('id-ID')}`
                    : ''}
                </p>
                {issue.resolvedNote ? (
                  <p className="mt-1.5 text-sm text-ink whitespace-pre-wrap break-words">
                    {issue.resolvedNote}
                  </p>
                ) : null}
                {canWrite ? (
                  <p className="mt-2 text-[11px] text-[#065F46]/90">
                    Verifikasi perbaikannya, lalu ubah status ke Closed bila sudah beres — atau
                    kembalikan ke Open / In Progress bila bug masih muncul.
                  </p>
                ) : null}
              </div>
            ) : null}

            {!editingDetails ? (
              <div>
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide">
                  Deskripsi
                </h3>
                <p className="mt-1.5 text-sm text-ink whitespace-pre-wrap break-words">
                  {issue.description || '—'}
                </p>
              </div>
            ) : null}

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
                  onClick={() => onAddToBoard?.(issue)}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-surface-border bg-surface text-ink hover:bg-surface-muted"
                >
                  <SquareKanban size={14} /> Tambahkan ke board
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
                    accept={ATTACHMENT_ACCEPT}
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
