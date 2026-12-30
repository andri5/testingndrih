import { Droppable } from 'react-beautiful-dnd'
import { Plus } from 'lucide-react'
import IssueBoardCard from './IssueBoardCard'

/** Single board column: header (dot, label, count, quick add) + droppable card list. */
export default function IssueBoardColumn({
  status,
  issues = [],
  count,
  canWrite,
  onOpenIssue,
  onAdd,
  highlightIds,
}) {
  const total = typeof count === 'number' ? count : issues.length
  return (
    <section
      className={`flex-1 min-w-[17rem] max-w-[22rem] rounded-xl border bg-surface-muted/60 ${status.columnClass}`}
      aria-label={`Kolom ${status.label}`}
    >
      <header className="flex items-center justify-between gap-2 px-3 py-2.5 border-b border-surface-border">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${status.dotClass}`} aria-hidden />
          <h3 className={`text-sm font-semibold truncate ${status.headerClass}`}>{status.label}</h3>
          <span
            className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full border border-surface-border bg-surface text-ink-muted"
            title={`${total} bug`}
          >
            {total}
          </span>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={onAdd}
            className="inline-flex items-center justify-center min-h-8 min-w-8 rounded-lg border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
            title={`Tambah bug di ${status.label}`}
            aria-label={`Tambah bug di ${status.label}`}
          >
            <Plus size={14} />
          </button>
        ) : null}
      </header>

      <Droppable droppableId={status.value} isDropDisabled={!canWrite}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`p-2 space-y-2 min-h-[8rem] max-h-[70vh] overflow-y-auto transition-colors ${
              snapshot.isDraggingOver ? 'bg-brand-soft/50' : ''
            }`}
          >
            {issues.length === 0 ? (
              <p className="text-xs text-ink-subtle text-center py-6">Belum ada bug</p>
            ) : null}
            {issues.map((issue, index) => (
              <IssueBoardCard
                key={issue.id}
                issue={issue}
                index={index}
                canWrite={canWrite}
                onOpen={onOpenIssue}
                highlight={Boolean(highlightIds?.has?.(issue.id))}
              />
            ))}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </section>
  )
}
