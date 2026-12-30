import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, ListTodo } from 'lucide-react'
import { taskAPI } from '../services/api'
import { taskKey } from '../utils/taskBoard'
import { taskStatusLabel } from '../constants/taskStatus'

const MAX_VISIBLE = 5

/** Dashboard widget: the user's not-yet-Done tasks across their projects. */
export default function OpenTasksWidget() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      setLoading(true)
      const res = await taskAPI.mine({ scope: 'all', limit: 500 })
      const all = res.data.tasks || []
      setTasks(all.filter((t) => t.status !== 'DONE'))
    } catch {
      /* ignore — widget stays empty */
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const visible = tasks.slice(0, MAX_VISIBLE)
  const hiddenCount = Math.max(0, tasks.length - MAX_VISIBLE)

  return (
    <div className="linear-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-sm font-semibold text-ink flex items-center gap-2 min-w-0">
          <ListTodo size={16} className="text-brand shrink-0" />
          <span className="truncate">Open Tasks</span>
        </h2>
        <div className="flex items-center gap-2 shrink-0">
          {!loading && tasks.length > 0 && (
            <span className="text-xs font-semibold text-brand-ink bg-brand-soft border border-brand/20 px-2 py-0.5 rounded-full">
              {tasks.length} open
            </span>
          )}
          <button
            type="button"
            onClick={() => navigate('/projects/my-tasks')}
            className="-my-1.5 py-1.5 text-xs font-medium text-brand hover:text-brand-hover hover:underline"
          >
            My Tasks →
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-ink-muted py-4 text-center">Loading…</p>
      ) : tasks.length === 0 ? (
        <div className="flex items-center gap-3 py-4 px-3 rounded-lg bg-brand-soft border border-brand/20">
          <CheckCircle2 size={20} className="text-brand shrink-0" />
          <p className="text-sm text-brand-ink">No open tasks — all done!</p>
        </div>
      ) : (
        <div className="space-y-2">
          {visible.map((task) => (
            <div key={task.id} className="p-3 rounded-md bg-surface-muted border border-surface-border">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold tracking-wide text-ink-subtle">
                    {taskKey(task) || 'TASK'}
                  </p>
                  <p className="font-medium text-ink text-sm truncate">{task.title}</p>
                </div>
                <span className="text-xs px-2 py-0.5 rounded border border-surface-border bg-surface text-ink-muted shrink-0">
                  {taskStatusLabel(task.status)}
                </span>
              </div>
              {task.projectId ? (
                <button
                  type="button"
                  onClick={() => navigate(`/projects/${task.projectId}`)}
                  className="text-xs text-brand hover:text-brand-hover hover:underline mt-1.5 font-medium"
                >
                  Buka board →
                </button>
              ) : null}
            </div>
          ))}
          {hiddenCount > 0 && (
            <p className="text-xs text-ink-subtle text-center pt-1">
              + {hiddenCount} more open task{hiddenCount !== 1 ? 's' : ''}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
