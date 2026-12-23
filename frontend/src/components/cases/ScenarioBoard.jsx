import { DragDropContext } from 'react-beautiful-dnd'
import ScenarioBoardColumn from './ScenarioBoardColumn'
import { movePayloadForDrop } from '../../utils/caseBoard'

/**
 * Test-case board (Cases page): columns follow the "Group by" selection
 * (priority / case type / folder). A drop is translated into
 * `{ scenarioId, groupBy, field, value }` or `{ scenarioId, groupBy: 'folder', folderId }`
 * — the optimistic update + API call live in the page.
 */
export default function ScenarioBoard({
  columns = [],
  groupBy = 'priority',
  dragEnabled = false,
  canDrag = () => false,
  folderLabelFor = () => null,
  onMove,
  onOpenScenario,
  onToggleFavorite,
}) {
  const handleDragEnd = (dropResult) => {
    const payload = movePayloadForDrop(dropResult, groupBy)
    if (payload) onMove?.(payload)
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 items-start">
        {columns.map((column) => (
          <ScenarioBoardColumn
            key={column.key}
            column={column}
            groupBy={groupBy}
            isDragDisabled={!dragEnabled}
            canDrag={canDrag}
            folderLabelFor={folderLabelFor}
            onOpenScenario={onOpenScenario}
            onToggleFavorite={onToggleFavorite}
          />
        ))}
      </div>
    </DragDropContext>
  )
}
