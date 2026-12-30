import { Draggable } from 'react-beautiful-dnd'
import { AlertTriangle, CheckCircle2, Circle, ListChecks, Star, XCircle } from 'lucide-react'
import SeverityBadge from '../SeverityBadge'
import PolarityBadge from '../PolarityBadge'
import { normalizeCasePriority, normalizeCaseType } from '../../utils/caseBoard'

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function LastResultChip({ result }) {
  if (!result?.status) return null
  const status = String(result.status).toUpperCase()
  const styles = {
    PASSED: { Icon: CheckCircle2, className: 'text-emerald-600', label: 'Passed' },
    FAILED: { Icon: XCircle, className: 'text-red-600', label: 'Failed' },
    BLOCKED: { Icon: AlertTriangle, className: 'text-amber-700', label: 'Blocked' },
    SKIPPED: { Icon: Circle, className: 'text-ink-muted', label: 'Skipped' },
    RUNNING: { Icon: Circle, className: 'text-brand', label: 'Running' },
    PENDING: { Icon: Circle, className: 'text-ink-subtle', label: 'Pending' },
  }
  const meta = styles[status] || { Icon: Circle, className: 'text-ink-subtle', label: status }
  const Icon = meta.Icon
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium ${meta.className}`}
      title={`Hasil terakhir: ${meta.label}`}
    >
      <Icon size={12} /> {meta.label}
    </span>
  )
}

/** One test-case card on the Cases board: code, title, priority, type, result, PIC. */
export default function ScenarioBoardCard({
  scenario,
  index,
  groupBy,
  canDrag,
  folderLabel,
  onOpen,
  onToggleFavorite,
}) {
  const priority = normalizeCasePriority(scenario.priority)
  const caseType = normalizeCaseType(scenario.caseType)
  const tags = Array.isArray(scenario.tags) ? scenario.tags : []
  const ownerName = scenario.owner?.name || scenario.owner?.email || null
  const steps = scenario.stepCount ?? scenario.steps ?? 0

  return (
    <Draggable draggableId={scenario.id} index={index} isDragDisabled={!canDrag}>
      {(provided, snapshot) => (
        <article
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onOpen?.(scenario)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onOpen?.(scenario)
            }
          }}
          className={`rounded-lg border bg-surface p-2.5 select-none transition-shadow ${
            snapshot.isDragging
              ? 'border-brand/50 shadow-lg ring-1 ring-brand/30'
              : 'border-surface-border hover:border-brand/40 hover:shadow-sm'
          } ${canDrag ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[10px] font-bold tracking-wide text-ink-subtle">
              {scenario.scenarioCode || '\u00A0'}
            </span>
            <div className="flex items-center gap-1.5">
              {onToggleFavorite ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleFavorite(scenario)
                  }}
                  aria-label={scenario.isFavorite ? 'Hapus favorit' : 'Tandai favorit'}
                  className={`inline-flex items-center justify-center w-5 h-5 rounded ${
                    scenario.isFavorite ? 'text-amber-500' : 'text-ink-subtle hover:text-amber-500'
                  }`}
                >
                  <Star size={12} fill={scenario.isFavorite ? 'currentColor' : 'none'} />
                </button>
              ) : null}
              <SeverityBadge priority={priority} />
            </div>
          </div>

          <p className="mt-1 text-sm font-semibold text-ink leading-snug line-clamp-2">
            {scenario.name}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted">
              {caseType}
            </span>
            <PolarityBadge polarity={scenario.polarity} />
            <LastResultChip result={scenario.lastResult} />
          </div>

          {tags.length > 0 ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="text-[10px] px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted"
                >
                  #{tag}
                </span>
              ))}
              {tags.length > 2 ? (
                <span className="text-[10px] text-ink-subtle">+{tags.length - 2}</span>
              ) : null}
            </div>
          ) : null}

          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-ink-subtle">
            <span className="inline-flex items-center gap-1 min-w-0">
              {ownerName ? (
                <span
                  className="inline-flex w-5 h-5 shrink-0 items-center justify-center rounded-full bg-brand-soft border border-brand/20 text-brand-ink text-[9px] font-bold"
                  title={ownerName}
                >
                  {initialsOf(ownerName)}
                </span>
              ) : null}
              <span className="truncate">{ownerName || 'Tanpa PIC'}</span>
            </span>
            <span className="inline-flex items-center gap-2 shrink-0">
              {groupBy !== 'folder' && folderLabel ? (
                <span className="truncate max-w-[7rem]" title={folderLabel}>
                  {folderLabel}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-0.5" title={`${steps} step`}>
                <ListChecks size={11} />
                {steps}
              </span>
            </span>
          </div>
        </article>
      )}
    </Draggable>
  )
}
