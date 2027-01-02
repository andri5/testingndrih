import { DragDropContext } from 'react-beautiful-dnd'
import TaskBoardColumn from './TaskBoardColumn'
import { TASK_STATUSES } from '../../constants/taskStatus'
import { movePayloadForDrop } from '../../utils/taskBoard'

/**
 * Jira-style task board: one column per status, drag cards between/inside columns.
 * Drop results are translated into `{ taskId, status, beforeId, afterId }` — the
 * optimistic update + API call live in the parent page.
 */
export default function TaskBoard({
  columns = {},
  counts = {},
  canWrite,
  onMove,
  onOpenTask,
  onAddToColumn,
  onAddSubtask,
}) {
  const handleDragEnd = (dropResult) => {
    const payload = movePayloadForDrop(columns, dropResult)
    if (payload) onMove?.(payload)
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 items-start">
        {TASK_STATUSES.map((status) => (
          <TaskBoardColumn
            key={status.value}
            status={status}
            tasks={columns[status.value] || []}
            count={counts[status.value]}
            canWrite={canWrite}
            onOpenTask={onOpenTask}
            onAdd={() => onAddToColumn?.(status.value)}
            onAddSubtask={onAddSubtask}
          />
        ))}
      </div>
    </DragDropContext>
  )
}
