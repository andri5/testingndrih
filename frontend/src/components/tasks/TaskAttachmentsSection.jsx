import { useState } from 'react'
import { Download, Eye, Paperclip, Trash2, Upload } from 'lucide-react'
import {
  ATTACHMENT_ACCEPT,
  attachmentIconMeta,
  formatFileSize,
  isImageMime,
} from '../../utils/attachments'
import AttachmentPreviewModal from '../AttachmentPreviewModal'

/**
 * Document list shared by the task detail drawer (internal board) and the public
 * shared-board drawer. Every row shows the type icon/thumbnail + meta
 * (type · size · source) and offers Lihat / Unduh; `onUpload` turns on the file
 * picker for task-owned files and `onDelete` adds a trash button on those rows.
 */
export default function TaskAttachmentsSection({
  attachments = [],
  onUpload,
  onDelete,
  uploading = false,
  emptyText = 'Belum ada lampiran.',
  className = '',
}) {
  const [preview, setPreview] = useState(null)
  const canUpload = typeof onUpload === 'function'

  const handleFiles = (e) => {
    const files = [...(e.target.files || [])]
    e.target.value = ''
    if (files.length > 0) onUpload(files)
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wide flex items-center gap-1">
          <Paperclip size={12} /> Lampiran ({attachments.length})
        </h3>
        {canUpload ? (
          <label
            className={`inline-flex items-center gap-1.5 min-h-8 px-2.5 rounded-lg text-[11px] font-semibold border border-surface-border bg-surface text-ink hover:bg-surface-muted cursor-pointer ${
              uploading ? 'opacity-60 pointer-events-none' : ''
            }`}
          >
            <Upload size={13} /> {uploading ? 'Mengunggah…' : 'Tambah lampiran'}
            <input
              type="file"
              accept={ATTACHMENT_ACCEPT}
              multiple
              className="hidden"
              aria-label="Tambah lampiran"
              onChange={handleFiles}
            />
          </label>
        ) : null}
      </div>

      {attachments.length === 0 ? (
        <p className="mt-1.5 text-xs text-ink-subtle">{emptyText}</p>
      ) : (
        <ul className="mt-1.5 space-y-2">
          {attachments.map((a) => {
            const meta = attachmentIconMeta(a.mimeType, a.originalName)
            return (
              <li
                key={`${a.source || 'file'}-${a.id}`}
                className="flex items-center gap-3 rounded-xl border border-surface-border bg-surface-muted/40 p-2.5"
              >
                {isImageMime(a.mimeType) ? (
                  <button
                    type="button"
                    onClick={() => setPreview(a)}
                    className="shrink-0"
                    title="Lihat gambar"
                    aria-label={`Lihat ${a.originalName}`}
                  >
                    <img
                      src={a.url}
                      alt={a.originalName}
                      className="w-10 h-10 rounded-lg object-cover border border-surface-border bg-white"
                    />
                  </button>
                ) : (
                  <span className="w-10 h-10 rounded-lg bg-white border border-surface-border flex items-center justify-center shrink-0">
                    <meta.Icon size={18} className={meta.tone} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-ink truncate" title={a.originalName}>
                    {a.originalName}
                  </p>
                  <p className="text-[11px] text-ink-subtle truncate">
                    {meta.label}
                    {a.size ? ` · ${formatFileSize(a.size)}` : ''}
                    {a.source ? ` · ${a.source}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreview(a)}
                    title="Lihat"
                    aria-label={`Lihat ${a.originalName}`}
                    className="inline-flex items-center justify-center min-h-8 min-w-8 p-1.5 rounded-lg border border-surface-border bg-surface text-brand hover:bg-brand-soft"
                  >
                    <Eye size={14} />
                  </button>
                  <a
                    href={a.url}
                    download={a.originalName}
                    title="Unduh"
                    aria-label={`Unduh ${a.originalName}`}
                    className="inline-flex items-center justify-center min-h-8 min-w-8 p-1.5 rounded-lg border border-surface-border bg-surface text-brand hover:bg-brand-soft"
                  >
                    <Download size={14} />
                  </a>
                  {onDelete && a.deletable ? (
                    <button
                      type="button"
                      onClick={() => onDelete(a.id)}
                      title="Hapus"
                      aria-label={`Hapus ${a.originalName}`}
                      className="inline-flex items-center justify-center min-h-8 min-w-8 p-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <AttachmentPreviewModal attachment={preview} onClose={() => setPreview(null)} />
    </div>
  )
}
