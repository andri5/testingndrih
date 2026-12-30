import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, RefreshCw, SquareKanban, UserCheck } from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../components/Layout'
import PageSubtitle from '../components/PageSubtitle'
import TaskBoard from '../components/tasks/TaskBoard'
import TaskDetailModal from '../components/tasks/TaskDetailModal'
import { taskAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { canMutateQa } from '../constants/roles'
import { groupTasksByStatus, moveTaskLocally } from '../utils/taskBoard'

const DEFAULT_COUNTS = { BACKLOG: 0, TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 }

/** Cross-project "My Tasks": one board with every task assigned to me across my projects. */
export default function MyTasksPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = canMutateQa(user?.role)

  const [tasks, setTasks] = useState([])
  const [counts, setCounts] = useState(DEFAULT_COUNTS)
  const [assignees, setAssignees] = useState([])
  const [loading, setLoading] = useState(true)
  const [detailTaskId, setDetailTaskId] = useState(null)
  const [scope, setScope] = useState('assigned')

  const load = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true)
      const res = await taskAPI.mine({ scope, limit: 500 })
      setTasks(res.data.tasks || [])
      setCounts({ ...DEFAULT_COUNTS, ...(res.data.counts || {}) })
    } catch {
      if (!silent) toast.error('Gagal memuat My Tasks')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [scope])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    let cancelled = false
    taskAPI
      .assignees()
      .then((res) => {
        if (!cancelled) setAssignees(res.data.assignees || [])
      })
      .catch(() => {
        /* assignee list simply stays empty */
      })
    return () => {
      cancelled = true
    }
  }, [])

  const columns = useMemo(() => groupTasksByStatus(tasks), [tasks])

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
            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink mb-1"
            >
              <ArrowLeft size={14} /> Semua proyek
            </button>
            <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
              <UserCheck size={22} className="text-brand" />
              My Tasks
            </h1>
            <PageSubtitle>
              {canWrite
                ? 'Semua task yang di-assign ke kamu di semua proyekmu — geser kartu untuk ubah status.'
                : 'Mode Viewer: kamu bisa melihat task yang di-assign, tapi tidak bisa memindahnya.'}
            </PageSubtitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-lg border border-surface-border bg-surface p-0.5"
              role="group"
              aria-label="Scope My Tasks"
            >
              <button
                type="button"
                onClick={() => setScope('assigned')}
                aria-pressed={scope === 'assigned'}
                className={`inline-flex items-center gap-1.5 min-h-9 px-3 rounded-md text-xs font-semibold transition-colors ${
                  scope === 'assigned' ? 'bg-brand text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Assigned ke saya
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                aria-pressed={scope === 'all'}
                className={`inline-flex items-center gap-1.5 min-h-9 px-3 rounded-md text-xs font-semibold transition-colors ${
                  scope === 'all' ? 'bg-brand text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Dibuat + assigned
              </button>
            </div>
            <button
              type="button"
              onClick={() => load()}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm border border-surface-border bg-surface hover:bg-surface-muted text-ink"
            >
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>

        <div className="linear-card p-3">
          {loading && tasks.length === 0 ? (
            <p className="text-sm text-ink-muted py-10 text-center">Memuat…</p>
          ) : tasks.length === 0 ? (
            <div className="py-12 text-center">
              <SquareKanban size={28} className="mx-auto text-ink-subtle" />
              <p className="mt-3 text-sm text-ink-muted">Belum ada task yang di-assign ke kamu.</p>
              <button
                type="button"
                onClick={() => navigate('/projects')}
                className="mt-3 inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-lg bg-brand hover:bg-brand-hover text-white text-xs font-semibold"
              >
                Buka proyek
              </button>
            </div>
          ) : (
            <TaskBoard
              columns={columns}
              counts={counts}
              canWrite={canWrite}
              onMove={handleMove}
              onOpenTask={(task) => setDetailTaskId(task.id)}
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
      />
    </Layout>
  )
}
