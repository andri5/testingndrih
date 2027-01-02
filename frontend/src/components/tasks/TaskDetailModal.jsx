import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Trash2,
  X,
  Pencil,
  Check,
  Bug,
  ClipboardList,
  CheckSquare,
  CornerDownRight,
  Plus,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { taskAPI } from '../../services/api'
import { TASK_STATUSES, TASK_PRIORITIES, taskStatusMeta } from '../../constants/taskStatus'
import { subtaskProgress, taskKey } from '../../utils/taskBoard'
import { issueKey } from '../../utils/issueBoard'
import TaskAttachmentsSection from './TaskAttachmentsSection'

const TITLE_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 5000

/** Task detail drawer: edit fields, sub-tasks, attachments, open linked case/bug, delete. */
export default function TaskDetailModal({
  taskId,
  open,
  canWrite,
  assignees = [],
  onClose,
  onChanged,
  onOpenTask,
}) {
  const navigate = useNavigate()
  const [task, setTask] = useState(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [tagsText, setTagsText] = useState('')
  const [editingDetails, setEditingDetails] = useState(false)
  const [titleText, setTitleText] = useState('')
  const [descriptionText, setDescriptionText] = useState('')
  const [subtaskTitle, setSubtaskTitle] = useState('')
  const [addingSubtask, setAddingSubtask] = useState(false)

  const applyTask = useCallback((data) => {
    setTask(data)
    setTagsText((data?.tags || []).join(', '))
    setTitleText(data?.title || '')
    setDescriptionText(data?.description || '')
  }, [])

  /** Re-read the open task so sub-tasks / attachments stay in sync after a mutation. */
  const reload = useCallback(async () => {
    if (!taskId) return
    try {
      const res = await taskAPI.getById(taskId)
      if (res.data?.task) applyTask(res.data.task)
    } catch {
      /* keep whatever is already on screen */
    }
  }, [taskId, applyTask])

  useEffect(() => {
    if (!open || !taskId) {
      setTask(null)
      setTagsText('')
      setEditingDetails(false)
      setSubtaskTitle('')
      return
    }
    let cancelled = false
    const run = async () => {
      try {
        setLoading(true)
        const res = await taskAPI.getById(taskId)
        if (cancelled) return
        applyTask(res.data.task)
        setEditingDetails(false)
        setSubtaskTitle('')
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
  }, [open, taskId, applyTask])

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
    const subtaskCount = (task.subtasks || []).length
    const question = subtaskCount
      ? `Hapus task ini beserta ${subtaskCount} sub-task-nya?`
      : 'Hapus task ini secara permanen?'
    if (!window.confirm(question)) return
    try {
      await taskAPI.delete(task.id)
      toast.success('Task dihapus')
      onClose?.()
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus task')
    }
  }

  const handleUpload = async (files) => {
    if (!task || !files?.length) return
    try {
      setUploading(true)
      await taskAPI.uploadAttachments(task.id, files)
      await reload()
      toast.success('Lampiran ditambahkan')
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal upload lampiran')
    } finally {
      setUploading(false)
    }
  }

  const handleDeleteAttachment = async (attachmentId) => {
    if (!task) return
    try {
      await taskAPI.deleteAttachment(task.id, attachmentId)
      setTask((prev) => ({
        ...prev,
        attachments: (prev?.attachments || []).filter((a) => a.id !== attachmentId),
      }))
      toast.success('Lampiran dihapus')
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus lampiran')
    }
  }

  const handleAddSubtask = async (e) => {
    e.preventDefault()
    const title = subtaskTitle.trim()
    if (!title) {
      toast.error('Judul sub-task tidak boleh kosong')
      return
    }
    if (!task?.project?.id) return
    try {
      setAddingSubtask(true)
      await taskAPI.create(task.project.id, { title, parentId: task.id })
      setSubtaskTitle('')
      await reload()
      toast.success('Sub-task ditambahkan')
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menambah sub-task')
    } finally {
      setAddingSubtask(false)
    }
  }

  const handleSubtaskStatus = async (subtaskId, status) => {
    try {
      const res = await taskAPI.update(subtaskId, { status })
      const nextStatus = res.data?.task?.status || status
      setTask((prev) =>
        prev
          ? {
              ...prev,
              subtasks: (prev.subtasks || []).map((sub) =>
                sub.id === subtaskId ? { ...sub, status: nextStatus } : sub
              ),
            }
          : prev
      )
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui sub-task')
    }
  }

  const handleDeleteSubtask = async (subtaskId) => {
    if (!window.confirm('Hapus sub-task ini secara permanen?')) return
    try {
      await taskAPI.delete(subtaskId)
      setTask((prev) =>
        prev
          ? { ...prev, subtasks: (prev.subtasks || []).filter((sub) => sub.id !== subtaskId) }
          : prev
      )
      toast.success('Sub-task dihapus')
      onChanged?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus sub-task')
    }
  }

  if (!open) return null

  const key = taskKey(task)
  const disabled = !canWrite || saving

  // Own uploads first, then the documents attached to the linked case + bug.
  const attachments = [
    ...(task?.attachments || []).map((a) => ({ ...a, source: 'Task', deletable: true })),
    ...(task?.scenario?.attachments || []).map((a) => ({ ...a, source: 'Test case' })),
    ...(task?.issue?.attachments || []).map((a) => ({
      ...a,
      source: `Bug${issueKey(task.issue) ? ` ${issueKey(task.issue)}` : ''}`,
    })),
  ]
  const subtasks = task?.subtasks || []
  const { total: subtaskTotal, done: subtaskDone } = subtaskProgress(task)
  const subtaskPercent = subtaskTotal > 0 ? Math.round((subtaskDone / subtaskTotal) * 100) : 0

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

            {task.parent ? (
              <button
                type="button"
                onClick={() => onOpenTask?.(task.parent.id)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline text-left"
              >
                <CornerDownRight size={13} className="shrink-0" />
                <span className="truncate">
                  Sub-task dari {taskKey({ ...task.parent, project: task.project }) || 'task induk'} ·{' '}
                  {task.parent.title}
                </span>
              </button>
            ) : null}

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

            <div className="rounded-xl border border-surface-border p-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide flex items-center gap-1">
                  <CheckSquare size={12} /> Sub-task ({subtaskTotal})
                </h3>
                {canWrite ? (
                  <form onSubmit={handleAddSubtask} className="flex items-center gap-1.5">
                    <input
                      value={subtaskTitle}
                      onChange={(e) => setSubtaskTitle(e.target.value)}
                      maxLength={TITLE_MAX_LENGTH}
                      placeholder="Judul sub-task…"
                      aria-label="Judul sub-task"
                      className="min-h-8 w-36 sm:w-44 rounded-lg border border-surface-border bg-surface px-2 py-1 text-xs text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand"
                    />
                    <button
                      type="submit"
                      disabled={addingSubtask || !subtaskTitle.trim()}
                      className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-[11px] font-semibold disabled:opacity-50 transition-colors"
                    >
                      <Plus size={13} /> Tambah
                    </button>
                  </form>
                ) : null}
              </div>

              {subtaskTotal > 0 ? (
                <div className="mt-2 flex items-center gap-2">
                  <span className="flex-1 h-1.5 rounded-full bg-surface-border overflow-hidden" aria-hidden>
                    <span className="block h-full bg-brand transition-all" style={{ width: `${subtaskPercent}%` }} />
                  </span>
                  <span className="text-[11px] text-ink-subtle shrink-0">
                    {subtaskDone}/{subtaskTotal} selesai
                  </span>
                </div>
              ) : null}

              {subtaskTotal === 0 ? (
                <p className="mt-1.5 text-xs text-ink-subtle">
                  {task.parent
                    ? 'Sub-task hanya boleh satu tingkat — task ini sudah menjadi sub-task.'
                    : 'Belum ada sub-task.'}
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {subtasks.map((sub) => {
                    const meta = taskStatusMeta(sub.status)
                    const subKey = taskKey({ ...sub, project: task.project })
                    const isDone = sub.status === 'DONE'
                    return (
                      <li
                        key={sub.id}
                        className="flex items-center gap-2 rounded-lg border border-surface-border bg-surface-muted/40 px-2 py-1.5"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                          aria-hidden
                        />
                        <button
                          type="button"
                          onClick={() => onOpenTask?.(sub.id)}
                          title="Buka sub-task"
                          className="min-w-0 flex-1 text-left"
                        >
                          {subKey ? (
                            <span className="text-[10px] font-bold text-ink-subtle mr-1.5">{subKey}</span>
                          ) : null}
                          <span
                            className={`text-xs ${
                              isDone ? 'line-through text-ink-subtle' : 'text-ink font-medium'
                            }`}
                          >
                            {sub.title}
                          </span>
                        </button>
                        <select
                          value={sub.status}
                          disabled={!canWrite}
                          onChange={(e) => handleSubtaskStatus(sub.id, e.target.value)}
                          aria-label={`Status ${sub.title}`}
                          className="min-h-8 rounded-lg border border-surface-border bg-surface px-1.5 py-1 text-[11px] text-ink disabled:opacity-60"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        {canWrite ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteSubtask(sub.id)}
                            aria-label={`Hapus sub-task ${sub.title}`}
                            title="Hapus sub-task"
                            className="inline-flex items-center justify-center min-h-8 min-w-8 rounded-lg border border-surface-border bg-surface text-ink-muted hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 size={13} />
                          </button>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <TaskAttachmentsSection
              attachments={attachments}
              uploading={uploading}
              onUpload={canWrite ? handleUpload : undefined}
              onDelete={canWrite ? handleDeleteAttachment : undefined}
              emptyText="Belum ada lampiran. Upload PDF, Excel, PPT, Word, CSV, atau gambar (maks 8MB)."
            />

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
