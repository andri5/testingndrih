import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Plus, RefreshCw, Search, SquareKanban, X, Link2 } from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../components/Layout'
import PageSubtitle from '../components/PageSubtitle'
import TaskBoard from '../components/tasks/TaskBoard'
import TaskCreateModal from '../components/tasks/TaskCreateModal'
import TaskDetailModal from '../components/tasks/TaskDetailModal'
import ShareProjectModal from '../components/tasks/ShareProjectModal'
import { projectAPI, taskAPI, scenarioAPI, issueAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { canMutateQa } from '../constants/roles'
import { TASK_PRIORITIES } from '../constants/taskStatus'
import { groupTasksByStatus, moveTaskLocally } from '../utils/taskBoard'

const DEFAULT_COUNTS = { BACKLOG: 0, TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 }
const SELECT_CLASS =
  'min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-xs text-ink'

export default function ProjectBoardPage() {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = canMutateQa(user?.role)

  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [counts, setCounts] = useState(DEFAULT_COUNTS)
  const [archivedCount, setArchivedCount] = useState(0)
  const [assignees, setAssignees] = useState([])
  const [scenarios, setScenarios] = useState([])
  const [issues, setIssues] = useState([])
  const [loading, setLoading] = useState(true)

  const [searchText, setSearchText] = useState('')
  const [filters, setFilters] = useState({ q: '', assigneeId: 'ALL', priority: 'ALL', archived: 'active' })

  const [detailTaskId, setDetailTaskId] = useState(null)
  const [createStatus, setCreateStatus] = useState(null)
  const [createParentId, setCreateParentId] = useState(null)
  const [shareOpen, setShareOpen] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => {
        const q = searchText.trim()
        if (f.q === q) return f
        return { ...f, q }
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchText])

  const load = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true)
        const params = { limit: 500, sort: 'board' }
        if (filters.q) params.q = filters.q
        if (filters.assigneeId !== 'ALL') params.assigneeId = filters.assigneeId
        if (filters.priority !== 'ALL') params.priority = filters.priority
        if (filters.archived !== 'active') params.archived = filters.archived

        const [projectRes, taskRes] = await Promise.all([
          projectAPI.getById(projectId),
          taskAPI.list(projectId, params),
        ])
        setProject(projectRes.data.project)
        setTasks(taskRes.data.tasks || [])
        setCounts({ ...DEFAULT_COUNTS, ...(taskRes.data.counts || {}) })
        setArchivedCount(taskRes.data.archivedCount ?? 0)
      } catch {
        if (!silent) toast.error('Gagal memuat papan proyek')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [projectId, filters]
  )

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    let cancelled = false
    taskAPI.assignees().then((res) => {
      if (!cancelled) setAssignees(res.data.assignees || [])
    }).catch(() => {})

    const loadScenarios = async () => {
      try {
        const all = []
        const take = 500
        let skip = 0
        for (let page = 0; page < 10; page += 1) {
          const res = await scenarioAPI.getAll(skip, take)
          const batch = res.data?.scenarios || []
          all.push(...batch)
          const total = res.data?.pagination?.total ?? all.length
          skip += batch.length
          if (!batch.length || skip >= total) break
        }
        if (!cancelled) setScenarios(all)
      } catch {
        /* scenario picker simply stays empty */
      }
    }
    loadScenarios()

    issueAPI.list({ limit: 500 }).then((res) => {
      if (!cancelled) setIssues(res.data.issues || [])
    }).catch(() => {})

    return () => {
      cancelled = true
    }
  }, [])

  const columns = useMemo(() => groupTasksByStatus(tasks), [tasks])

  const filtersActive =
    Boolean(filters.q) || filters.assigneeId !== 'ALL' || filters.priority !== 'ALL' || filters.archived !== 'active'

  const clearFilters = () => {
    setSearchText('')
    setFilters({ q: '', assigneeId: 'ALL', priority: 'ALL', archived: 'active' })
  }

  const handleMove = async (payload) => {
    const moved = tasks.find((t) => t.id === payload.taskId)
    if (!moved) return
    const fromStatus = moved.status
    const prevTasks = tasks
    const prevCounts = counts

    setTasks((prev) => moveTaskLocally(prev, payload))
    if (fromStatus !== payload.status) {
      setCounts((prev) => ({
        ...prev,
        [fromStatus]: Math.max(0, (prev[fromStatus] ?? 0) - 1),
        [payload.status]: (prev[payload.status] ?? 0) + 1,
      }))
    }

    try {
      const res = await taskAPI.move(payload.taskId, {
        status: payload.status,
        beforeId: payload.beforeId,
        afterId: payload.afterId,
      })
      const updated = res.data?.task
      if (updated) {
        setTasks((prev) => prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)))
      }
      if (updated && filters.archived !== 'active' && fromStatus !== payload.status) load()
    } catch (err) {
      setTasks(prevTasks)
      setCounts(prevCounts)
      toast.error(err.response?.data?.message || 'Gagal memindahkan task')
    }
  }

  return (
    <Layout>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate('/projects')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink mb-1">
              <ArrowLeft size={14} /> Semua proyek
            </button>
            <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
              <SquareKanban size={22} className="text-brand" />
              {project ? project.name : '…'}
            </h1>
            {project ? (
              <p className="text-xs text-ink-subtle font-semibold">{project.key}</p>
            ) : null}
            <PageSubtitle>
              {canWrite
                ? 'Geser kartu untuk ubah status, klik kartu untuk detail, atau **+** di kolom untuk tambah task.'
                : 'Mode Viewer: kamu bisa melihat papan, tapi tidak bisa memindah / mengubah task.'}
            </PageSubtitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => load()}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm border border-surface-border bg-surface hover:bg-surface-muted text-ink">
              <RefreshCw size={14} /> Refresh
            </button>
            {canWrite ? (
              <button type="button" onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-10 rounded-lg border border-surface-border bg-surface hover:bg-surface-muted text-ink text-sm font-semibold px-3.5 py-2">
                <Link2 size={15} /> Share
              </button>
            ) : null}
            {canWrite ? (
              <button type="button" onClick={() => { setCreateParentId(null); setCreateStatus('TODO') }}
                className="inline-flex items-center gap-1.5 min-h-10 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-3.5 py-2 shadow-sm shadow-brand/20 transition-colors">
                <Plus size={15} /> Task baru
              </button>
            ) : null}
          </div>
        </div>

        <div className="linear-card p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[12rem]">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
            <input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Cari judul / deskripsi…"
              className="w-full min-h-10 rounded-lg border border-surface-border bg-surface pl-8 pr-2.5 py-2 text-xs text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
              aria-label="Cari task" />
          </div>
          <select value={filters.priority} onChange={(e) => setFilters((f) => ({ ...f, priority: e.target.value }))}
            className={SELECT_CLASS} aria-label="Filter priority">
            <option value="ALL">Semua priority</option>
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <select value={filters.assigneeId} onChange={(e) => setFilters((f) => ({ ...f, assigneeId: e.target.value }))}
            className={SELECT_CLASS} aria-label="Filter assignee">
            <option value="ALL">Semua assignee</option>
            {assignees.map((u) => (
              <option key={u.id} value={u.id}>{u.name || u.email}</option>
            ))}
          </select>
          <select value={filters.archived} onChange={(e) => setFilters((f) => ({ ...f, archived: e.target.value }))}
            className={SELECT_CLASS} aria-label="Filter arsip">
            <option value="active">Task aktif</option>
            <option value="archived">Arsip ({archivedCount})</option>
            <option value="all">Aktif + arsip</option>
          </select>
          {filtersActive ? (
            <button type="button" onClick={clearFilters}
              className="inline-flex items-center gap-1 min-h-10 px-2.5 rounded-lg text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted">
              <X size={13} /> Reset
            </button>
          ) : null}
        </div>

        <div className="linear-card p-3">
          {loading && tasks.length === 0 ? (
            <p className="text-sm text-ink-muted py-10 text-center">Memuat…</p>
          ) : (
            <TaskBoard
              columns={columns}
              counts={counts}
              canWrite={canWrite}
              onMove={handleMove}
              onOpenTask={(task) => setDetailTaskId(task.id)}
              onAddToColumn={(status) => {
                setCreateParentId(null)
                setCreateStatus(status)
              }}
              onAddSubtask={(task) => {
                setCreateParentId(task.id)
                setCreateStatus(task.status)
              }}
            />
          )}
        </div>
      </div>

      <TaskDetailModal
        taskId={detailTaskId}
        open={!!detailTaskId}
        canWrite={canWrite}
        assignees={assignees}
        onClose={() => setDetailTaskId(null)}
        onChanged={() => load({ silent: true })}
        onOpenTask={(id) => setDetailTaskId(id)}
      />

      <TaskCreateModal
        open={createStatus !== null}
        projectId={projectId}
        initialStatus={createStatus || 'TODO'}
        parentId={createParentId}
        parentOptions={tasks}
        scenarios={scenarios}
        issues={issues}
        assignees={assignees}
        onClose={() => {
          setCreateStatus(null)
          setCreateParentId(null)
        }}
        onCreated={() => load()}
      />

      <ShareProjectModal projectId={projectId} open={shareOpen} onClose={() => setShareOpen(false)} />
    </Layout>
  )
}

