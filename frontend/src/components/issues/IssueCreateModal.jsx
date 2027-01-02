import { useEffect, useRef, useState } from 'react'
import { Bug, Paperclip, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { issueAPI } from '../../services/api'
import CasePickerSelect from '../CasePickerSelect'
import { SEVERITY_LEVELS, severitySelectClass } from '../../constants/severity'
import { ISSUE_STATUSES } from '../../constants/issueStatus'
import { filesFromClipboardOrDrop } from '../../utils/clipboardFiles'
import { ATTACHMENT_ACCEPT } from '../../utils/attachments'
import { findSqlInjectionInForm, SQLI_REJECT_MESSAGE } from '../../utils/sqlInjectionGuard'
import { FIELD_RULES, sanitizeFieldInput, validateFormFields } from '../../utils/validation'

const EMPTY_FORM = {
  title: '',
  description: '',
  severity: 'MEDIUM',
  status: 'OPEN',
  scenarioId: '',
  stepNumber: '',
  assigneeId: '',
  tags: '',
}

/** "Buat bug" modal — reachable from the page header and each board column "+". */
export default function IssueCreateModal({
  open,
  initialStatus,
  scenarios = [],
  assignees = [],
  onClose,
  onCreated,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [pendingFiles, setPendingFiles] = useState([])
  const [saving, setSaving] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [pasteActive, setPasteActive] = useState(false)
  const fileInputRef = useRef(null)
  const pasteZoneRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setForm({ ...EMPTY_FORM, status: initialStatus || 'OPEN' })
    setPendingFiles([])
    setDragOver(false)
  }, [open, initialStatus])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const handlePasteOrDrop = (e) => {
    const files = filesFromClipboardOrDrop(e)
    if (!files.length) return
    e.preventDefault()
    e.stopPropagation()
    setPendingFiles((prev) => [...prev, ...files])
    toast.success(files.length > 1 ? `${files.length} gambar ditambahkan` : 'Screenshot ditambahkan')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (findSqlInjectionInForm({ title: form.title, description: form.description })) {
      toast.error(SQLI_REJECT_MESSAGE)
      return
    }
    const invalid = validateFormFields([
      { key: 'title', kind: 'title', value: form.title, required: true, label: 'Judul bug' },
      { key: 'description', kind: 'description', value: form.description, label: 'Deskripsi' },
      { key: 'stepNumber', kind: 'number', value: form.stepNumber, label: 'Step #' },
    ])
    if (invalid) {
      toast.error(invalid.message)
      return
    }
    try {
      setSaving(true)
      const res = await issueAPI.create({
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        severity: form.severity,
        status: form.status,
        scenarioId: form.scenarioId || undefined,
        stepNumber: form.stepNumber ? Number(form.stepNumber) : undefined,
        assigneeId: form.assigneeId || undefined,
        tags: form.tags.trim() || undefined,
      })
      const issueId = res.data?.issue?.id
      if (issueId && pendingFiles.length > 0) {
        await issueAPI.uploadAttachments(issueId, pendingFiles)
      }
      toast.success('Bug tersimpan')
      onCreated?.(res.data?.issue)
      onClose?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan bug')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Buat bug"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="my-8 w-full max-w-lg rounded-xl border border-surface-border bg-surface p-5 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
            <Bug size={16} className="text-brand" /> Catat bug manual
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form bug"
            className="inline-flex items-center justify-center min-h-9 min-w-9 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Judul *</label>
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: sanitizeFieldInput('title', e.target.value) }))}
            maxLength={FIELD_RULES.title.max}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
            placeholder="Contoh: Tombol Bayar tidak responsif di mobile"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Deskripsi</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: sanitizeFieldInput('description', e.target.value) }))}
            maxLength={FIELD_RULES.description.max}
            rows={3}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
            placeholder="Langkah reproduce, expected vs actual…"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label className="text-xs font-medium text-ink-muted">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-brand focus:border-brand"
            >
              {ISSUE_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-ink-muted">Severity</label>
            <select
              value={form.severity}
              onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
              className={`severity-select mt-1 w-full rounded-lg border px-2.5 py-2 text-sm font-semibold outline-none focus:ring-1 transition-colors ${severitySelectClass(form.severity)}`}
            >
              {SEVERITY_LEVELS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-ink-muted">Step #</label>
            <input
              type="text"
              inputMode={FIELD_RULES.number.inputMode}
              maxLength={FIELD_RULES.number.max}
              value={form.stepNumber}
              onChange={(e) => setForm((f) => ({ ...f, stepNumber: sanitizeFieldInput('number', e.target.value) }))}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
              placeholder="Opsional"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div>
            <label className="text-xs font-medium text-ink-muted">Assignee</label>
            <select
              value={form.assigneeId}
              onChange={(e) => setForm((f) => ({ ...f, assigneeId: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-brand focus:border-brand"
            >
              <option value="">Unassigned</option>
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>{u.name || u.email}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-ink-muted">Label (pisahkan dengan koma)</label>
            <input
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              maxLength={120}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
              placeholder="checkout, mobile"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Case (opsional)</label>
          <CasePickerSelect
            value={form.scenarioId}
            onChange={(scenarioId) => setForm((f) => ({ ...f, scenarioId }))}
            scenarios={scenarios}
            className="mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted flex items-center gap-1">
            <Paperclip size={12} /> Attachment (gambar, PDF, Excel, PPT, Word — max 8MB)
          </label>
          <input
            ref={fileInputRef}
            type="file"
            accept={ATTACHMENT_ACCEPT}
            multiple
            onChange={(e) => setPendingFiles((prev) => [...prev, ...(e.target.files || [])])}
            className="mt-1 block w-full text-xs text-ink-muted"
          />
          <div
            ref={pasteZoneRef}
            tabIndex={0}
            role="button"
            aria-label="Paste screenshot bug"
            onClick={() => pasteZoneRef.current?.focus()}
            onFocus={() => setPasteActive(true)}
            onBlur={() => setPasteActive(false)}
            onPaste={handlePasteOrDrop}
            onDragOver={(e) => {
              e.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              setDragOver(false)
              handlePasteOrDrop(e)
            }}
            className={`mt-2 rounded-lg border border-dashed px-3 py-3 text-center text-[11px] outline-none transition-colors cursor-text ${
              dragOver || pasteActive
                ? 'border-brand bg-brand-soft text-brand-ink'
                : 'border-surface-border bg-surface-muted text-ink-subtle'
            }`}
          >
            Tempel screenshot (Ctrl+V / paste), atau drag gambar ke sini
          </div>
          {pendingFiles.length > 0 && (
            <p className="text-[11px] text-ink-subtle mt-1 break-all line-clamp-2">
              {pendingFiles.length} file dipilih: {pendingFiles.map((f) => f.name).join(', ')}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-4 py-2.5 disabled:opacity-50 shadow-sm shadow-brand/20 transition-colors"
        >
          <Bug size={16} className="shrink-0" />
          {saving ? 'Menyimpan…' : 'Simpan bug'}
        </button>
      </form>
    </div>
  )
}
