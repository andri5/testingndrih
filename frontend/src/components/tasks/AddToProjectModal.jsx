import { useEffect, useState } from 'react'
import { SquareKanban, X } from 'lucide-react'
import toast from 'react-hot-toast'
import { projectAPI, taskAPI } from '../../services/api'
import { TASK_STATUSES, TASK_PRIORITIES } from '../../constants/taskStatus'

const EMPTY_FORM = { projectId: '', title: '', status: 'TODO', priority: 'MEDIUM' }

/**
 * "Tambahkan ke board" — turn a bug or a case into a linked task in a chosen project.
 * Exactly one of `issue` / `scenario` should be provided to prefill + link.
 */
export default function AddToProjectModal({ open, issue, scenario, onClose, onCreated }) {
  const [projects, setProjects] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm({
      projectId: '',
      title: issue?.title || scenario?.name || '',
      status: 'TODO',
      priority: 'MEDIUM',
    })
    let cancelled = false
    projectAPI
      .list()
      .then((res) => {
        if (!cancelled) setProjects((res.data.projects || []).filter((p) => !p.isArchived))
      })
      .catch(() => {
        /* project list simply stays empty */
      })
    return () => {
      cancelled = true
    }
  }, [open, issue, scenario])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const sourceLabel = issue ? 'bug' : scenario ? 'case' : 'item'

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.projectId) {
      toast.error('Pilih proyek tujuan')
      return
    }
    const title = form.title.trim()
    if (!title) {
      toast.error('Judul task tidak boleh kosong')
      return
    }
    try {
      setSaving(true)
      await taskAPI.create(form.projectId, {
        title,
        status: form.status,
        priority: form.priority,
        issueId: issue?.id || undefined,
        scenarioId: scenario?.id || undefined,
      })
      toast.success('Task ditambahkan ke board')
      onCreated?.()
      onClose?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menambahkan task')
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
      aria-label="Tambahkan ke board"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="my-8 w-full max-w-md rounded-xl border border-surface-border bg-surface p-5 space-y-3 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
            <SquareKanban size={16} className="text-brand" /> Tambahkan {sourceLabel} ke board
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="inline-flex items-center justify-center min-h-9 min-w-9 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Proyek *</label>
          <select
            value={form.projectId}
            onChange={(e) => setForm((f) => ({ ...f, projectId: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-sm text-ink outline-none focus:ring-1 focus:ring-brand focus:border-brand"
          >
            <option value="">Pilih proyek…</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.key})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-medium text-ink-muted">Judul task *</label>
          <input
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            maxLength={200}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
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
        </div>

        <button
          type="submit"
          disabled={saving || projects.length === 0}
          className="w-full min-h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-4 py-2.5 disabled:opacity-50 shadow-sm shadow-brand/20 transition-colors"
        >
          <SquareKanban size={16} className="shrink-0" />
          {saving ? 'Menyimpan…' : 'Tambahkan ke board'}
        </button>
        {projects.length === 0 ? (
          <p className="text-[11px] text-ink-subtle text-center">
            Belum ada proyek — buat proyek dulu di menu Projects.
          </p>
        ) : null}
      </form>
    </div>
  )
}
