import { useState } from 'react'
import { Draggable } from 'react-beautiful-dnd'
import { Bug, CalendarClock, CheckSquare, ChevronDown, ClipboardList, Plus } from 'lucide-react'
import { sortedSubtasks, subtaskProgress, taskKey } from '../../utils/taskBoard'
import { taskPriorityMeta, taskStatusMeta } from '../../constants/taskStatus'
import { issueKey } from '../../utils/issueBoard'

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join('')
}

function shortDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
}

/** One task card on the board: key, priority, title, linked case/bug, labels, assignee, due date. */
export default function TaskBoardCard({ task, index, canWrite, onOpen, onAddSubtask }) {
  const [showSubtasks, setShowSubtasks] = useState(false)
  const key = taskKey(task)
  const priority = taskPriorityMeta(task.priority)
  const assigneeName = task.assignee?.name || task.assignee?.email || null
  const tags = Array.isArray(task.tags) ? task.tags : []
  const linkedBug = task.issue ? issueKey(task.issue) : null
  const due = task.dueDate
  const subtasks = sortedSubtasks(task)
  const { total: subtaskTotal, done: subtaskDone } = subtaskProgress(task)
  const subtaskPercent = subtaskTotal > 0 ? Math.round((subtaskDone / subtaskTotal) * 100) : 0
  const canAddSubtask = canWrite && typeof onAddSubtask === 'function'
  // Buttons inside the card must not start a drag (the whole card is the drag handle).
  const stopDrag = (e) => e.stopPropagation()

  return (
    <Draggable draggableId={task.id} index={index} isDragDisabled={!canWrite}>
      {(provided, snapshot) => (
        <article
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onOpen?.(task)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onOpen?.(task)
            }
          }}
          className={`group rounded-lg border bg-surface p-2.5 select-none transition-shadow cursor-pointer ${
            snapshot.isDragging
              ? 'border-brand/50 shadow-lg ring-1 ring-brand/30'
              : 'border-surface-border hover:border-brand/40 hover:shadow-sm'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[10px] font-bold tracking-wide text-ink-subtle">
              {key || '\u00A0'}
            </span>
            <span
              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border ${priority.badgeClass}`}
            >
              {priority.label}
            </span>
          </div>

          <p className="mt-1 text-sm font-semibold text-ink leading-snug line-clamp-2">{task.title}</p>
          {task.description ? (
            <p className="mt-1 text-[11px] text-ink-muted line-clamp-1">{task.description}</p>
          ) : null}

          {(task.scenario || task.issue) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {task.scenario ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded border border-brand/25 bg-brand-soft text-brand-ink">
                  <ClipboardList size={11} /> {task.scenario.name}
                </span>
              ) : null}
              {task.issue ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted">
                  <Bug size={11} /> {linkedBug}
                </span>
              ) : null}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {tags.slice(0, 3).map((tag) => (
              <span
                key={tag}
                className="text-[10px] px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted"
              >
                #{tag}
              </span>
            ))}
            {tags.length > 3 ? (
              <span className="text-[10px] text-ink-subtle">+{tags.length - 3}</span>
            ) : null}
          </div>

          {subtaskTotal > 0 ? (
            <div
              className="mt-2 rounded-lg border border-surface-border bg-surface-muted/50"
              onMouseDown={stopDrag}
              onClick={stopDrag}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowSubtasks((v) => !v)}
                aria-expanded={showSubtasks}
                aria-label={`Sub-task ${subtaskDone}/${subtaskTotal}`}
                className="w-full flex items-center gap-1.5 px-2 py-1.5 text-[11px] font-semibold text-ink-muted hover:text-ink"
              >
                <CheckSquare size={12} className="shrink-0 text-brand" aria-hidden />
                <span className="shrink-0 tabular-nums">
                  {subtaskDone}/{subtaskTotal}
                </span>
                <span className="flex-1 h-1 rounded-full bg-surface-border overflow-hidden" aria-hidden>
                  <span
                    className="block h-full bg-brand transition-all"
                    style={{ width: `${subtaskPercent}%` }}
                  />
                </span>
                <ChevronDown
                  size={12}
                  className={`shrink-0 transition-transform ${showSubtasks ? 'rotate-180' : ''}`}
                  aria-hidden
                />
              </button>

              {showSubtasks ? (
                <ul className="px-1.5 pb-1.5 space-y-0.5">
                  {subtasks.map((sub) => {
                    const meta = taskStatusMeta(sub.status)
                    const subKey = taskKey({ ...sub, project: task.project })
                    const isDone = sub.status === 'DONE'
                    return (
                      <li key={sub.id}>
                        <button
                          type="button"
                          onClick={() => onOpen?.({ ...sub, project: task.project })}
                          className="w-full flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-surface"
                          aria-label={`Buka sub-task ${sub.title}`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                            aria-hidden
                          />
                          {subKey ? (
                            <span className="text-[10px] font-bold text-ink-subtle shrink-0">
                              {subKey}
                            </span>
                          ) : null}
                          <span
                            className={`text-[11px] truncate ${
                              isDone ? 'line-through text-ink-subtle' : 'text-ink'
                            }`}
                            title={sub.title}
                          >
                            {sub.title}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-subtle">
            <span className="inline-flex items-center gap-1 min-w-0">
              {assigneeName ? (
                <span
                  className="inline-flex w-5 h-5 shrink-0 items-center justify-center rounded-full bg-brand-soft border border-brand/20 text-brand-ink text-[9px] font-bold"
                  title={assigneeName}
                >
                  {initialsOf(assigneeName)}
                </span>
              ) : null}
              <span className="truncate">{assigneeName || 'Unassigned'}</span>
            </span>
            {due ? (
              <span className="inline-flex items-center gap-0.5 shrink-0">
                <CalendarClock size={11} />
                {shortDate(due)}
              </span>
            ) : null}
          </div>

          {canAddSubtask ? (
            <button
              type="button"
              onMouseDown={stopDrag}
              onClick={(e) => {
                e.stopPropagation()
                onAddSubtask(task)
              }}
              aria-label={`Tambah sub-task untuk ${task.title}`}
              className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-brand hover:underline opacity-70 group-hover:opacity-100 focus:opacity-100"
            >
              <Plus size={11} /> Sub-task
            </button>
          ) : null}
        </article>
      )}
    </Draggable>
  )
}
