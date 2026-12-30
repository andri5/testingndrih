import { DragDropContext } from 'react-beautiful-dnd'
import IssueBoardColumn from './IssueBoardColumn'
import { ISSUE_STATUSES } from '../../constants/issueStatus'
import { movePayloadForDrop } from '../../utils/issueBoard'

/**
 * Jira-style bug board: one column per status, drag cards between/inside columns.
 * Drop results are translated into `{ issueId, status, beforeId, afterId }` — the
 * optimistic update + API call live in the parent page.
 */
export default function IssueBoard({
  columns = {},
  counts = {},
  canWrite,
  onMove,
  onOpenIssue,
  onAddToColumn,
  highlightIds,
}) {
  const handleDragEnd = (dropResult) => {
    const payload = movePayloadForDrop(columns, dropResult)
    if (payload) onMove?.(payload)
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 items-start">
        {ISSUE_STATUSES.map((status) => (
          <IssueBoardColumn
            key={status.value}
            status={status}
            issues={columns[status.value] || []}
            count={counts[status.value]}
            canWrite={canWrite}
            onOpenIssue={onOpenIssue}
            onAdd={() => onAddToColumn?.(status.value)}
            highlightIds={highlightIds}
          />
        ))}
      </div>
    </DragDropContext>
  )
}
