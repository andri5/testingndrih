import { useEffect, useState } from 'react'
import { SquareKanban, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { taskAPI } from '../../services/api'
import CasePickerSelect from '../CasePickerSelect'
import { TASK_STATUSES, TASK_PRIORITIES } from '../../constants/taskStatus'
import { issueKey } from '../../utils/issueBoard'
import { taskKey } from '../../utils/taskBoard'

const EMPTY_FORM = {
  title: '',
  description: '',
  status: 'TODO',
  priority: 'MEDIUM',
  assigneeId: '',
  dueDate: '',
  tags: '',
  scenarioId: '',
  issueId: '',
  parentId: '',
}

/**
 * "Buat task" modal — reachable from the board header, each column "+" and the
 * card "Sub-task" shortcut (which pre-selects the parent card).
 */
export default function TaskCreateModal({
  open,
  projectId,
  initialStatus,
  parentId = null,
  parentOptions = [],
  scenarios = [],
  issues = [],
  assignees = [],
  onClose,
  onCreated,
}) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm({ ...EMPTY_FORM, status: initialStatus || 'TODO', parentId: parentId || '' })
  }, [open, initialStatus, parentId])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    const title = form.title.trim()
    if (!title) {
      toast.error('Judul task tidak boleh kosong')
      return
    }
    try {
      setSaving(true)
      const res = await taskAPI.create(projectId, {
        title,
        description: form.description.trim() || undefined,
        status: form.status,
        priority: form.priority,
        assigneeId: form.assigneeId || undefined,
        dueDate: form.dueDate || undefined,
        tags: form.tags.trim() || undefined,
        scenarioId: form.scenarioId || undefined,
        issueId: form.issueId || undefined,
        parentId: form.parentId || undefined,
      })
      toast.success('Task tersimpan')
      onCreated?.(res.data?.task)
      onClose?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan task')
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
      aria-label="Buat task"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="my-8 w-full max-w-lg rounded-xl border border-surface-border bg-surface p-5 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
            <SquareKanban size={16} className="text-brand" />{' '}
            {form.parentId ? 'Sub-task baru' : 'Task baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form task"
            className="inline-flex items-center justify-center min-h-9 min-w-9 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Judul *</label>
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            maxLength={200}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
            placeholder="Contoh: Update skenario checkout"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Deskripsi</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            maxLength={5000}
            rows={3}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
            placeholder="Detail pekerjaan, konteks, acceptance criteria…"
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
              {TASK_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-ink-muted">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-brand focus:border-brand"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-ink-muted">Due date</label>
            <input
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-brand focus:border-brand"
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
              placeholder="checkout, regression"
            />
          </div>
        </div>

        {parentOptions.length > 0 ? (
          <div>
            <label className="text-xs font-medium text-ink-muted">Task induk (opsional)</label>
            <select
              value={form.parentId}
              onChange={(e) => setForm((f) => ({ ...f, parentId: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-brand focus:border-brand"
            >
              <option value="">Tanpa induk (task biasa)</option>
              {parentOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {taskKey(option) ? `${taskKey(option)} · ` : ''}
                  {option.title}
                </option>
              ))}
            </select>
            {form.parentId ? (
              <p className="mt-1 text-[11px] text-ink-subtle">
                Sub-task tampil di dalam kartu induk, bukan sebagai kolom baru.
              </p>
            ) : null}
          </div>
        ) : null}

        <div>
          <label className="text-xs font-medium text-ink-muted">Link Case (opsional)</label>
          <CasePickerSelect
            value={form.scenarioId}
            onChange={(scenarioId) => setForm((f) => ({ ...f, scenarioId }))}
            scenarios={scenarios}
            className="mt-1"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Link Bug (opsional)</label>
          <select
            value={form.issueId}
            onChange={(e) => setForm((f) => ({ ...f, issueId: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-brand focus:border-brand"
          >
            <option value="">Tanpa bug</option>
            {issues.map((issue) => (
              <option key={issue.id} value={issue.id}>
                {issueKey(issue) || 'BUG'} · {issue.title}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full min-h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-4 py-2.5 disabled:opacity-50 shadow-sm shadow-brand/20 transition-colors"
        >
          <SquareKanban size={16} className="shrink-0" />
          {saving ? 'Menyimpan…' : 'Simpan task'}
        </button>
      </form>
    </div>
  )
}
