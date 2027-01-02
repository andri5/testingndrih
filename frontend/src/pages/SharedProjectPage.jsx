import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { SquareKanban } from 'lucide-react'
import TaskBoard from '../components/tasks/TaskBoard'
import SharedTaskDetailDrawer from '../components/tasks/SharedTaskDetailDrawer'
import { groupTasksByStatus } from '../utils/taskBoard'

const API_BASE = '/api'

/** Public read-only report: a shared project's kanban board (no login required). */
export default function SharedProjectPage() {
  const { token } = useParams()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [project, setProject] = useState(null)
  const [tasks, setTasks] = useState([])
  const [counts, setCounts] = useState({})
  const [selectedTask, setSelectedTask] = useState(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${API_BASE}/public/shared-projects/${encodeURIComponent(token)}`)
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(
            data.message ||
              (res.status === 410 ? 'This share link has expired' : 'Share link not found')
          )
        }
        if (!cancelled) {
          setProject(data.project)
          setTasks(data.tasks || [])
          setCounts(data.counts || {})
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'Failed to load shared project')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  const columns = groupTasksByStatus(tasks)

  return (
    <div className="min-h-screen bg-surface-muted text-ink">
      <div className="mx-auto max-w-[1600px] p-4 sm:p-6 space-y-5">
        {loading ? (
          <p className="text-center py-16 text-ink-muted">Loading…</p>
        ) : error ? (
          <div className="linear-card p-8 text-center">
            <p className="text-sm text-ink-muted">{error}</p>
          </div>
        ) : (
          <>
            <header className="linear-card p-4">
              <div className="flex items-center gap-2">
                <SquareKanban size={20} className="text-brand shrink-0" />
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-ink truncate">{project?.name}</h1>
                  <p className="text-xs text-ink-subtle font-semibold">{project?.key}</p>
                </div>
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Papan kanban read-only (share link) — klik kartu untuk lihat detail.
              </p>
            </header>

            <div className="linear-card p-3">
              <TaskBoard
                columns={columns}
                counts={counts}
                canWrite={false}
                onOpenTask={setSelectedTask}
              />
            </div>
          </>
        )}
      </div>

      <SharedTaskDetailDrawer
        task={selectedTask}
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTask(null)}
      />
    </div>
  )
}
