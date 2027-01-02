import { Trash2 } from 'lucide-react'
import { attachmentIconMeta, isImageMime } from '../../utils/attachments'

/** Attachment thumbnails shared by the bug list, detail modal and create modal. */
export default function IssueAttachmentThumbs({ attachments = [], onDelete, onPreview }) {
  if (!attachments.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {attachments.map((a) => {
        const { label, Icon, tone } = attachmentIconMeta(a.mimeType, a.originalName)
        return (
          <div
            key={a.id}
            className="relative group rounded-lg border border-surface-border overflow-hidden bg-surface-muted"
          >
            {isImageMime(a.mimeType) ? (
              <button type="button" onClick={() => onPreview?.(a.url)} title={a.originalName}>
                <img src={a.url} alt={a.originalName} className="w-16 h-16 object-cover" />
              </button>
            ) : (
              <a
                href={a.url}
                target="_blank"
                rel="noreferrer"
                className="w-16 h-16 flex flex-col items-center justify-center text-[10px] text-ink-muted px-1"
                title={`${a.originalName} — buka`}
              >
                <Icon size={16} className={tone} />
                <span className="truncate w-full text-center mt-0.5">{label}</span>
              </a>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={() => onDelete(a.id)}
                className="absolute top-0.5 right-0.5 min-w-7 min-h-7 inline-flex items-center justify-center rounded bg-black/65 text-white"
                title="Hapus"
                aria-label="Hapus attachment"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
