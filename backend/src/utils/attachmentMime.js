/**
 * MIME helpers for bug / test-case attachments.
 *
 * Browsers (and some OS file pickers) send `application/octet-stream` for Office
 * documents instead of the real mime. Falling back to the file extension keeps the
 * stored `mimeType` useful so the UI can show the right icon and let users view /
 * download the file.
 */
const EXT_TO_MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ods': 'application/vnd.oasis.opendocument.spreadsheet',
  '.csv': 'text/csv',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.odp': 'application/vnd.oasis.opendocument.presentation',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.odt': 'application/vnd.oasis.opendocument.text',
}

const GENERIC_MIMES = new Set(['', 'application/octet-stream', 'binary/octet-stream'])

/**
 * Resolve the mime we store/serve for an upload. Generic mimes are mapped from the
 * original filename extension; everything else is returned lower-cased as-is.
 * @param {string} mime
 * @param {string} originalName
 */
export function normalizeAttachmentMime(mime, originalName = '') {
  const raw = String(mime || '').toLowerCase()
  if (!GENERIC_MIMES.has(raw)) return raw
  const name = String(originalName || '').toLowerCase()
  const dot = name.lastIndexOf('.')
  if (dot === -1) return raw
  return EXT_TO_MIME[name.slice(dot)] || raw
}

/** Mime types accepted for bug + test-case attachments: images, PDF, Excel, PPT, Word. */
export const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/pdf',
  // Excel
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.oasis.opendocument.spreadsheet',
  'text/csv',
  // PowerPoint
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.oasis.opendocument.presentation',
  // Word
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.oasis.opendocument.text',
])

/** True when the upload is an allowed image / PDF / Office document. */
export function isAllowedAttachmentMime(mime, originalName = '') {
  return ALLOWED_MIME.has(normalizeAttachmentMime(mime, originalName))
}
