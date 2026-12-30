import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, SquareKanban, Archive, Pencil, Trash2, RefreshCw, UserCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../components/Layout'
import PageSubtitle from '../components/PageSubtitle'
import { projectAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { canMutateQa } from '../constants/roles'
import { TASK_STATUSES } from '../constants/taskStatus'

const EMPTY_FORM = { key: '', name: '', description: '', color: '#0F766E' }

function ProjectCard({ project, canWrite, onOpen, onEdit, onArchive, onDelete }) {
  const counts = project.taskCounts || {}
  const total = project.totalTasks || 0
  const done = counts.DONE || 0
  const pct = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <article className="linear-card p-4 flex flex-col gap-3 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <button type="button" onClick={() => onOpen(project)} className="text-left min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className="inline-flex w-8 h-8 items-center justify-center rounded-lg text-white text-xs font-bold shrink-0"
              style={{ backgroundColor: project.color || '#0F766E' }}
              aria-hidden
            >
              {(project.key || '?').slice(0, 2)}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-ink truncate">{project.name}</h2>
              <p className="text-[11px] font-semibold text-ink-subtle">{project.key}</p>
            </div>
          </div>
          {project.description ? (
            <p className="mt-2 text-xs text-ink-muted line-clamp-2">{project.description}</p>
          ) : null}
        </button>
        {canWrite ? (
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" onClick={() => onEdit(project)} aria-label="Edit proyek" title="Edit proyek"
              className="inline-flex items-center justify-center min-h-8 min-w-8 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink">
              <Pencil size={13} />
            </button>
            <button type="button" onClick={() => onArchive(project)} aria-label="Arsip / aktifkan" title={project.isArchived ? 'Aktifkan kembali' : 'Arsipkan'}
              className="inline-flex items-center justify-center min-h-8 min-w-8 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink">
              <Archive size={13} />
            </button>
            <button type="button" onClick={() => onDelete(project)} aria-label="Hapus proyek" title="Hapus proyek"
              className="inline-flex items-center justify-center min-h-8 min-w-8 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100">
              <Trash2 size={13} />
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TASK_STATUSES.map((s) => (
          <span key={s.value} className="text-[10px] px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted">
            {s.label} {counts[s.value] || 0}
          </span>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between text-[11px] text-ink-subtle mb-1">
          <span>{total} task</span>
          <span>{pct}% selesai</span>
        </div>
        <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </article>
  )
}

function ProjectFormModal({ open, editing, onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (editing) {
      setForm({
        key: editing.key || '',
        name: editing.name || '',
        description: editing.description || '',
        color: editing.color || '#0F766E',
      })
    } else {
      setForm(EMPTY_FORM)
    }
  }, [open, editing])

  if (!open) return null

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.key.trim()) {
      toast.error('Nama dan key proyek wajib diisi')
      return
    }
    try {
      setSaving(true)
      if (editing) {
        await projectAPI.update(editing.id, {
          name: form.name.trim(),
          key: form.key.trim(),
          description: form.description.trim() || undefined,
          color: form.color,
        })
        toast.success('Proyek diperbarui')
      } else {
        await projectAPI.create({
          name: form.name.trim(),
          key: form.key.trim(),
          description: form.description.trim() || undefined,
          color: form.color,
        })
        toast.success('Proyek dibuat')
      }
      onSaved?.()
      onClose?.()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan proyek')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4" onClick={onClose} role="dialog" aria-modal="true" aria-label="Form proyek">
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="my-8 w-full max-w-md rounded-xl border border-surface-border bg-surface p-5 space-y-3 shadow-2xl">
        <h2 className="text-sm font-semibold text-ink flex items-center gap-2">
          <SquareKanban size={16} className="text-brand" /> {editing ? 'Edit proyek' : 'Proyek baru'}
        </h2>
        <div>
          <label className="text-xs font-medium text-ink-muted">Key (2–6 huruf, mis. APP) *</label>
          <input value={form.key} onChange={(e) => setForm((f) => ({ ...f, key: e.target.value.toUpperCase() }))} maxLength={6}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm font-semibold uppercase text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none" placeholder="APP" />
        </div>
        <div>
          <label className="text-xs font-medium text-ink-muted">Nama *</label>
          <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={80}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none" placeholder="Aplikasi Mobile" />
        </div>
        <div>
          <label className="text-xs font-medium text-ink-muted">Deskripsi</label>
          <textarea value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={3} maxLength={2000}
            className="mt-1 w-full rounded-lg border border-surface-border bg-surface px-3 py-2 text-sm text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none" placeholder="Tujuan proyek…" />
        </div>
        <div>
          <label className="text-xs font-medium text-ink-muted">Warna</label>
          <input type="color" value={form.color} onChange={(e) => setForm((f) => ({ ...f, color: e.target.value }))}
            className="mt-1 h-10 w-16 rounded-lg border border-surface-border bg-surface p-1" />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={onClose} disabled={saving}
            className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-lg text-xs font-semibold border border-surface-border bg-surface text-ink hover:bg-surface-muted disabled:opacity-60">
            Batal
          </button>
          <button type="submit" disabled={saving}
            className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold disabled:opacity-60 transition-colors">
            {saving ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default function ProjectsPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = canMutateQa(user?.role)

  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [includeArchived, setIncludeArchived] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const res = await projectAPI.list({ archived: includeArchived ? 'all' : undefined })
      setProjects(res.data.projects || [])
    } catch {
      toast.error('Gagal memuat proyek')
    } finally {
      setLoading(false)
    }
  }, [includeArchived])

  useEffect(() => {
    load()
  }, [load])

  const handleArchive = async (project) => {
    try {
      await projectAPI.update(project.id, { isArchived: !project.isArchived })
      toast.success(project.isArchived ? 'Proyek diaktifkan kembali' : 'Proyek diarsipkan')
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengubah status proyek')
    }
  }

  const handleDelete = async (project) => {
    if (!window.confirm(`Hapus proyek "${project.name}" beserta seluruh task di dalamnya?`)) return
    try {
      await projectAPI.delete(project.id)
      toast.success('Proyek dihapus')
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal menghapus proyek')
    }
  }

  const activeProjects = projects.filter((p) => !p.isArchived)
  const archivedProjects = projects.filter((p) => p.isArchived)

  return (
    <Layout>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
              <SquareKanban size={22} className="text-brand" />
              Projects
            </h1>
            <PageSubtitle>
              Satu proyek = satu papan Kanban. Kartu task bisa di-link ke **Case** & **Bug** untuk tracking skenario dan bug dalam satu board.
            </PageSubtitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => load()}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm border border-surface-border bg-surface hover:bg-surface-muted text-ink">
              <RefreshCw size={14} /> Refresh
            </button>
            <button type="button" onClick={() => navigate('/projects/my-tasks')}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-lg text-sm border border-surface-border bg-surface hover:bg-surface-muted text-ink">
              <UserCheck size={14} /> My Tasks
            </button>
            <label className="inline-flex items-center gap-2 min-h-10 px-3 rounded-lg border border-surface-border bg-surface text-sm text-ink cursor-pointer">
              <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} className="accent-brand" />
              Tampilkan arsip
            </label>
            {canWrite ? (
              <button type="button" onClick={() => { setEditing(null); setFormOpen(true) }}
                className="inline-flex items-center gap-1.5 min-h-10 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-3.5 py-2 shadow-sm shadow-brand/20 transition-colors">
                <Plus size={15} /> Proyek baru
              </button>
            ) : null}
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-ink-muted py-10 text-center">Memuat…</p>
        ) : activeProjects.length === 0 && archivedProjects.length === 0 ? (
          <div className="linear-card p-10 text-center">
            <p className="text-sm text-ink-muted">Belum ada proyek.</p>
            {canWrite ? (
              <button type="button" onClick={() => { setEditing(null); setFormOpen(true) }}
                className="mt-3 inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold">
                <Plus size={14} /> Buat proyek pertama
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {activeProjects.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {activeProjects.map((project) => (
                  <ProjectCard key={project.id} project={project} canWrite={canWrite}
                    onOpen={(p) => navigate(`/projects/${p.id}`)}
                    onEdit={(p) => { setEditing(p); setFormOpen(true) }}
                    onArchive={handleArchive}
                    onDelete={handleDelete} />
                ))}
              </div>
            ) : null}

            {archivedProjects.length > 0 ? (
              <div>
                <h2 className="text-sm font-semibold text-ink-muted uppercase tracking-wide mb-2">Arsip</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 opacity-70">
                  {archivedProjects.map((project) => (
                    <ProjectCard key={project.id} project={project} canWrite={canWrite}
                      onOpen={(p) => navigate(`/projects/${p.id}`)}
                      onEdit={(p) => { setEditing(p); setFormOpen(true) }}
                      onArchive={handleArchive}
                      onDelete={handleDelete} />
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}

        <ProjectFormModal open={formOpen} editing={editing} onClose={() => setFormOpen(false)} onSaved={load} />
      </div>
    </Layout>
  )
}


