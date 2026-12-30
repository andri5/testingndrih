import { Draggable } from 'react-beautiful-dnd'
import { Paperclip } from 'lucide-react'
import SeverityBadge from '../SeverityBadge'
import { issueKey } from '../../utils/issueBoard'

function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
}

function shortDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })
}

/** One bug card on the board (Jira-style): key, severity, title, labels, assignee. */
export default function IssueBoardCard({ issue, index, canWrite, onOpen, highlight }) {
  const key = issueKey(issue)
  const scenarioName = issue.scenario?.name || issue.execution?.scenario?.name || null
  const attachmentCount = issue.attachments?.length || 0
  const assigneeName = issue.assignee?.name || issue.assignee?.email || null
  const tags = Array.isArray(issue.tags) ? issue.tags : []
  const solvedBy = issue.resolvedByName || null
  const solvedTitle = solvedBy
    ? `Diselesaikan oleh ${solvedBy}${issue.resolvedAt ? ` · ${new Date(issue.resolvedAt).toLocaleString('id-ID')}` : ''}`
    : 'Ditandai selesai oleh developer — menunggu verifikasi QA'

  return (
    <Draggable draggableId={issue.id} index={index} isDragDisabled={!canWrite}>
      {(provided, snapshot) => (
        <article
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onOpen?.(issue)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              onOpen?.(issue)
            }
          }}
          className={`rounded-lg border bg-surface p-2.5 select-none transition-shadow cursor-pointer ${
            snapshot.isDragging
              ? 'border-brand/50 shadow-lg ring-1 ring-brand/30'
              : highlight
                ? 'border-[#10B981]/60 ring-2 ring-[#10B981]/50 shadow-sm'
                : 'border-surface-border hover:border-brand/40 hover:shadow-sm'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-[10px] font-bold tracking-wide text-ink-subtle">
              {key || '\u00A0'}
            </span>
            <SeverityBadge severity={issue.severity} />
          </div>

          <p className="mt-1 text-sm font-semibold text-ink leading-snug line-clamp-2">{issue.title}</p>
          {issue.description ? (
            <p className="mt-1 text-[11px] text-ink-muted line-clamp-1">{issue.description}</p>
          ) : null}

          <p className="mt-1.5 text-[11px] text-ink-subtle truncate">
            {scenarioName || 'Tanpa skenario'}
            {issue.stepNumber != null ? ` · Step ${issue.stepNumber}` : ''}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span
              className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                issue.source === 'MANUAL'
                  ? 'bg-brand-soft text-brand-ink'
                  : 'bg-accent-soft text-accent-ink'
              }`}
            >
              {issue.source === 'MANUAL' ? 'Manual' : 'Auto'}
            </span>
            {issue.status === 'RESOLVED' ? (
              <span
                className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-[#10B981]/45 bg-[#ECFDF5] text-[#065F46]"
                title={solvedTitle}
              >
                ✓ Solved
              </span>
            ) : null}
            {issue.archivedAt ? (
              <span
                className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted"
                title={`Diarsipkan ${new Date(issue.archivedAt).toLocaleString()}`}
              >
                Arsip
              </span>
            ) : null}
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
            <span className="inline-flex items-center gap-2 shrink-0">
              {attachmentCount > 0 ? (
                <span className="inline-flex items-center gap-0.5">
                  <Paperclip size={11} />
                  {attachmentCount}
                </span>
              ) : null}
              <span>{shortDate(issue.createdAt)}</span>
            </span>
          </div>
        </article>
      )}
    </Draggable>
  )
}
