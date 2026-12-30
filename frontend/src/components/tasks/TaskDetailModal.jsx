import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Trash2, X, Pencil, Check, Bug, ClipboardList } from 'lucide-react'
import toast from 'react-hot-toast'
import { taskAPI } from '../../services/api'
import { TASK_STATUSES, TASK_PRIORITIES } from '../../constants/taskStatus'
import { taskKey } from '../../utils/taskBoard'
import { issueKey } from '../../utils/issueBoard'

const TITLE_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 5000

/** Task detail drawer: edit fields, open linked case/bug, delete. VIEWER is read-only. */
export default function TaskDetailModal({
  taskId,
  open,
  canWrite,
  assignees = [],
  onClose,
  onChanged,
}) {
  const navigate = useNavigate()
  const [task, setTask] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [tagsText, setTagsText] = useState('')
  const [editingDetails, setEditingDetails] = useState(false)
  const [titleText, setTitleText] = useState('')
  const [descriptionText, setDescriptionText] = useState('')

  useEffect(() => {
    if (!open || !taskId) {
      setTask(null)
      setTagsText('')
      setEditingDetails(false)
      return
    }
    let cancelled = false
    const run = async () => {
      try {
        setLoading(true)
        const res = await taskAPI.getById(taskId)
        if (cancelled) return
        const data = res.data.task
        setTask(data)
        setTagsText((data?.tags || []).join(', '))
        setTitleText(data?.title || '')
        setDescriptionText(data?.description || '')
        setEditingDetails(false)
      } catch (err) {
        if (!cancelled) toast.error(err.response?.data?.message || 'Gagal memuat task')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [open, taskId])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      if (editingDetails) {
        setTitleText(task?.title || '')
        setDescriptionText(task?.description || '')
        setEditingDetails(false)
      } else onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, editingDetails, task])

  const patch = async (data, message) => {
    if (!task) return false
    try {
      setSaving(true)
      const res = await taskAPI.update(task.id, data)
      const updated = res.data?.task
      if (updated) setTask(updated)
      toast.success(message || 'Task diperbarui')
      onChanged?.(updated)
      return true
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui task')
      return false
    } finally {
      setSaving(false)
    }
  }

  const handleTagsSubmit = async (e) => {
    e.preventDefault()
    await patch({ tags: tagsText }, 'Label diperbarui')
  }

  const handleDetailsSubmit = async (e) => {
    e.preventDefault()
    const title = titleText.trim()
    if (!title) {
      toast.error('Judul task tidak boleh kosong')
      return
    }
    const ok = await patch(
      { title, description: descriptionText.trim() },
      'Judul & deskripsi diperbarui'
    )
    if (ok) setEditingDetails(false)
  }

  const handleDelete = async () => {
    if (!task) return
    if (!window.confirm('Hapus task ini secara permanen?')) return
    try {
      await taskAPI.delete(task.id)
      toast.success('Task dihapus')
      onClose?.()
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus task')
    }
  }

  if (!open) return null

  const key = taskKey(task)
  const disabled = !canWrite || saving

  return (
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
            <span className="text-xs font-bold tracking-wide text-ink-subtle">{key || 'TASK'}</span>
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
        {loading && !task ? (
          <p className="text-sm text-ink-muted py-10 text-center">Memuat…</p>
        ) : !task ? (
          <p className="text-sm text-ink-muted py-10 text-center">Task tidak ditemukan.</p>
        ) : (
          <div className="p-4 space-y-4">
            <div>
              {editingDetails ? (
                <form onSubmit={handleDetailsSubmit} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wide">Judul task</label>
                    <input
                      value={titleText}
                      maxLength={TITLE_MAX_LENGTH}
                      disabled={disabled}
                      onChange={(e) => setTitleText(e.target.value)}
                      className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm font-semibold text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink-muted uppercase tracking-wide">Deskripsi</label>
                    <textarea
                      value={descriptionText}
                      maxLength={DESCRIPTION_MAX_LENGTH}
                      rows={5}
                      disabled={disabled}
                      onChange={(e) => setDescriptionText(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand disabled:opacity-60"
                    />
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
                      onClick={() => setEditingDetails(false)}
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
                    <h2 className="text-lg font-bold text-ink leading-snug break-words">{task.title}</h2>
                    {canWrite ? (
                      <button
                        type="button"
                        onClick={() => setEditingDetails(true)}
                        disabled={disabled}
                        className="inline-flex items-center gap-1.5 shrink-0 min-h-8 px-2.5 rounded-lg text-xs font-semibold border border-surface-border bg-surface text-ink hover:bg-surface-muted disabled:opacity-60"
                      >
                        <Pencil size={13} /> Edit
                      </button>
                    ) : null}
                  </div>
                  <p className="mt-1 text-[11px] text-ink-subtle">
                    Dibuat {new Date(task.createdAt).toLocaleString()}
                    {task.updatedAt ? ` · Diperbarui ${new Date(task.updatedAt).toLocaleString()}` : ''}
                  </p>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-ink-muted">
                Status
                <select
                  value={task.status}
                  disabled={disabled}
                  onChange={(e) => patch({ status: e.target.value }, 'Status diperbarui')}
                  className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                >
                  {TASK_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-ink-muted">
                Priority
                <select
                  value={task.priority}
                  disabled={disabled}
                  onChange={(e) => patch({ priority: e.target.value }, 'Priority diperbarui')}
                  className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-ink-muted">
                Assignee
                <select
                  value={task.assignee?.id || ''}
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
              <label className="block text-xs font-medium text-ink-muted">
                Due date
                <input
                  type="date"
                  value={task.dueDate ? String(task.dueDate).slice(0, 10) : ''}
                  disabled={disabled}
                  onChange={(e) => patch({ dueDate: e.target.value || null }, 'Due date diperbarui')}
                  className="mt-1 w-full min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink disabled:opacity-60"
                />
              </label>
            </div>

            <form onSubmit={handleTagsSubmit} className="block text-xs font-medium text-ink-muted">
              Label (pisahkan dengan koma, maks 5)
              <div className="mt-1 flex gap-2">
                <input
                  value={tagsText}
                  disabled={disabled}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="checkout, regression"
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

            {!editingDetails && task.description ? (
              <div>
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide">Deskripsi</h3>
                <p className="mt-1.5 text-sm text-ink whitespace-pre-wrap break-words">{task.description}</p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              {task.scenario?.id ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.()
                    navigate(`/scenarios/${task.scenario.id}`)
                  }}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-surface-border bg-surface text-ink hover:bg-surface-muted"
                >
                  <ClipboardList size={14} /> {task.scenario.name}
                </button>
              ) : null}
              {task.issue?.id ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose?.()
                    navigate(`/issues?issue=${task.issue.id}`)
                  }}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-surface-border bg-surface text-ink hover:bg-surface-muted"
                >
                  <Bug size={14} /> {issueKey(task.issue) || 'BUG'}
                </button>
              ) : null}
              {canWrite ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                >
                  <Trash2 size={14} /> Hapus
                </button>
              ) : null}
            </div>
          </div>
        )}
      </aside>
    </div>
  )
}
