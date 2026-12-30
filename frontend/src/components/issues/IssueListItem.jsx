import { Archive, Link2, Paperclip } from 'lucide-react'
import SeverityBadge from '../SeverityBadge'
import IssueAttachmentThumbs from './IssueAttachmentThumbs'
import ActionTip from '../ActionTip'
import { ISSUE_STATUSES, issueStatusLabel } from '../../constants/issueStatus'
import { issueKey } from '../../utils/issueBoard'

/** One bug row in the List view (keeps every action the old list had). */
export default function IssueListItem({
  issue,
  canWrite,
  onOpenDetail,
  onStatusChange,
  onShare,
  onUploadClick,
  onArchive,
  onDeleteAttachment,
  onPreview,
  onOpenScenario,
}) {
  const scenario = issue.scenario || issue.execution?.scenario || null
  const key = issueKey(issue)
  const tags = Array.isArray(issue.tags) ? issue.tags : []
  const assigneeName = issue.assignee?.name || issue.assignee?.email || null

  return (
    <div className="rounded-lg border border-surface-border bg-surface p-3 hover:border-brand/40 hover:bg-brand-soft/30 transition-colors">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-[1_1_12rem]">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {key ? (
              <span className="text-[10px] font-bold tracking-wide text-ink-subtle">{key}</span>
            ) : null}
            <button
              type="button"
              onClick={() => onOpenDetail?.(issue)}
              className="font-semibold text-sm text-ink hover:text-brand text-left"
            >
              {issue.title}
            </button>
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
                title={
                  issue.resolvedByName
                    ? `Diselesaikan oleh ${issue.resolvedByName}${issue.resolvedAt ? ` · ${new Date(issue.resolvedAt).toLocaleString('id-ID')}` : ''}`
                    : 'Menunggu verifikasi QA'
                }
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
            <SeverityBadge severity={issue.severity} />
            {tags.map((tag) => (
              <span
                key={tag}
                className="text-[10px] px-1.5 py-0.5 rounded border border-surface-border bg-surface-muted text-ink-muted"
              >
                #{tag}
              </span>
            ))}
          </div>
          {issue.description && (
            <p className="text-xs text-ink-muted line-clamp-2">{issue.description}</p>
          )}
          <p className="text-xs text-ink-subtle mt-1">
            {scenario?.name || 'Tanpa skenario'}
            {issue.stepNumber != null ? ` · Step ${issue.stepNumber}` : ''}
            {assigneeName ? ` · ${assigneeName}` : ''}
            {' · '}
            {new Date(issue.createdAt).toLocaleString()}
          </p>
          {scenario?.id && (
            <button
              type="button"
              onClick={() => onOpenScenario?.(scenario.id)}
              className="text-xs text-brand hover:text-brand-hover hover:underline mt-1 font-medium"
            >
              Buka skenario →
            </button>
          )}
          <IssueAttachmentThumbs
            attachments={issue.attachments || []}
            onPreview={onPreview}
            onDelete={
              canWrite
                ? (attachmentId) => onDeleteAttachment?.(issue.id, attachmentId)
                : undefined
            }
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canWrite ? (
            <>
              <button
                type="button"
                onClick={() => onUploadClick?.(issue.id)}
                className="inline-flex items-center justify-center min-h-10 min-w-10 text-xs font-semibold rounded border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
                title="Tambah attachment (klik lalu paste)"
                aria-label="Tambah attachment"
              >
                <Paperclip size={14} />
              </button>
              <ActionTip tipId="bugs.share">
                <button
                  type="button"
                  onClick={() => onShare?.(issue.id)}
                  className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold px-3 rounded border border-brand/25 bg-brand-soft text-brand-ink hover:bg-brand/15"
                  title="Share ke developer"
                >
                  <Link2 size={14} /> Share
                </button>
              </ActionTip>
              {issue.archivedAt || issue.status === 'CLOSED' ? (
                <button
                  type="button"
                  onClick={() => onArchive?.(issue)}
                  className="inline-flex items-center justify-center min-h-10 min-w-10 text-xs font-semibold rounded border border-surface-border bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink"
                  title={issue.archivedAt ? 'Batalkan arsip' : 'Arsipkan bug'}
                  aria-label={issue.archivedAt ? 'Batalkan arsip' : 'Arsipkan bug'}
                >
                  <Archive size={14} />
                </button>
              ) : null}
              <select
                value={issue.status}
                onChange={(e) => onStatusChange?.(issue.id, e.target.value)}
                className="min-h-10 text-xs px-2.5 py-2 rounded border border-surface-border bg-surface text-ink"
                aria-label="Ubah status"
              >
                {ISSUE_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </>
          ) : (
            <span className="min-h-10 inline-flex items-center text-xs px-2.5 py-2 rounded border border-surface-border bg-surface-muted text-ink-muted">
              {issueStatusLabel(issue.status)}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
