import { FileSpreadsheet, FileText, FileType, Presentation } from 'lucide-react'

/**
 * Shared helpers for bug + test-case attachments.
 * Mime is checked first, the filename extension is the fallback (browsers often
 * send `application/octet-stream` for Office files).
 */

/** `accept` attribute for attachment file pickers (images + PDF + Office documents). */
export const ATTACHMENT_ACCEPT = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/csv',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.csv',
  '.ppt',
  '.pptx',
  '.odt',
  '.ods',
  '.odp',
].join(',')

export function isImageMime(mime) {
  return String(mime || '')
    .toLowerCase()
    .startsWith('image/')
}

/** 'image' | 'pdf' | 'excel' | 'ppt' | 'word' | 'file' */
export function attachmentKind(mime, name = '') {
  const m = String(mime || '').toLowerCase()
  const n = String(name || '').toLowerCase()
  if (isImageMime(m)) return 'image'
  if (m.includes('pdf') || n.endsWith('.pdf')) return 'pdf'
  if (
    m.includes('sheet') ||
    m.includes('excel') ||
    m.includes('csv') ||
    /\.(xlsx?|csv|ods)$/.test(n)
  ) {
    return 'excel'
  }
  if (m.includes('presentation') || m.includes('powerpoint') || /\.(pptx?|odp)$/.test(n)) {
    return 'ppt'
  }
  if (m.includes('word') || m.includes('msword') || /\.(docx?|odt)$/.test(n)) return 'word'
  return 'file'
}

const KIND_META = {
  image: { label: 'Gambar', Icon: FileText, tone: 'text-brand' },
  pdf: { label: 'PDF', Icon: FileText, tone: 'text-brand' },
  excel: { label: 'Excel', Icon: FileSpreadsheet, tone: 'text-emerald-600' },
  ppt: { label: 'PPT', Icon: Presentation, tone: 'text-orange-600' },
  word: { label: 'Word', Icon: FileType, tone: 'text-sky-600' },
  file: { label: 'File', Icon: FileText, tone: 'text-brand' },
}

/** Icon component + short label + tone class for an attachment. */
export function attachmentIconMeta(mime, name = '') {
  const kind = attachmentKind(mime, name)
  return { kind, ...KIND_META[kind] }
}

export function formatFileSize(bytes) {
  if (!bytes && bytes !== 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
