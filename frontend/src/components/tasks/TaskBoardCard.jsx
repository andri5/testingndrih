import { Draggable } from 'react-beautiful-dnd'
import { Bug, CalendarClock, ClipboardList } from 'lucide-react'
import { taskKey } from '../../utils/taskBoard'
import { taskPriorityMeta } from '../../constants/taskStatus'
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
export default function TaskBoardCard({ task, index, canWrite, onOpen }) {
  const key = taskKey(task)
  const priority = taskPriorityMeta(task.priority)
  const assigneeName = task.assignee?.name || task.assignee?.email || null
  const tags = Array.isArray(task.tags) ? task.tags : []
  const linkedBug = task.issue ? issueKey(task.issue) : null
  const due = task.dueDate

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
          className={`rounded-lg border bg-surface p-2.5 select-none transition-shadow cursor-pointer ${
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
        </article>
      )}
    </Draggable>
  )
}
