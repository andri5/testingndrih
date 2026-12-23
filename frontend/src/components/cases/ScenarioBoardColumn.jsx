import { Droppable } from 'react-beautiful-dnd'
import ScenarioBoardCard from './ScenarioBoardCard'

/** One Cases board column (priority, type or folder) with its droppable card list. */
export default function ScenarioBoardColumn({
  column,
  groupBy,
  isDragDisabled,
  canDrag,
  folderLabelFor,
  onOpenScenario,
  onToggleFavorite,
}) {
  const items = column.items || []
  return (
    <section
      className={`flex-1 min-w-[17rem] max-w-[22rem] rounded-xl border bg-surface-muted/60 ${
        column.columnClass || 'border-surface-border'
      }`}
      aria-label={`Kolom ${column.label}`}
    >
      <header className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-surface-border">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${column.dotClass || 'bg-brand'}`}
            aria-hidden
          />
          <h3
            className={`text-sm font-semibold truncate ${column.headerClass || 'text-ink'}`}
            title={column.label}
          >
            {column.label}
          </h3>
          <span
            className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full border border-surface-border bg-surface text-ink-muted"
            title={`${items.length} case`}
          >
            {items.length}
          </span>
        </div>
      </header>

      <Droppable droppableId={column.key} isDropDisabled={isDragDisabled}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`p-2 space-y-2 min-h-[8rem] max-h-[70vh] overflow-y-auto transition-colors ${
              snapshot.isDraggingOver ? 'bg-brand-soft/50' : ''
            }`}
          >
            {items.length === 0 ? (
              <p className="text-xs text-ink-subtle text-center py-6">Belum ada case</p>
            ) : null}
            {items.map((scenario, index) => (
              <ScenarioBoardCard
                key={scenario.id}
                scenario={scenario}
                index={index}
                groupBy={groupBy}
                canDrag={canDrag(scenario)}
                folderLabel={folderLabelFor(scenario)}
                onOpen={onOpenScenario}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  )
}
