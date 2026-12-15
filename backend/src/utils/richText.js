/**
 * Lightweight rich-text helpers for the safe HTML subset (bold / italic / underline + br).
 */
const ALLOWED_TAG_RE = /<\s*\/?\s*(b|strong|i|em|u|br)\b[^>]*>/gi
const DISALLOWED_TAG_RE = /<(?!\/?\s*(?:b|i|u|br)\b)[^>]*>/gi
const SCRIPT_BLOCK_RE = /<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi
const ANY_TAG_RE = /<\/?[^>]+>/g

/** Normalize/sanitize rich text to the safe subset (attributes stripped). */
export function sanitizeRichText(input) {
  if (input == null) return input
  let s = String(input)
  if (!s) return ''
  s = s.replace(SCRIPT_BLOCK_RE, '')
  s = s.replace(ALLOWED_TAG_RE, (match, tag) => {
    const t = String(tag).toLowerCase()
    if (t === 'br') return '<br>'
    const norm = t === 'strong' ? 'b' : t === 'em' ? 'i' : t
    const closing = /^<\s*\//.test(match)
    return closing ? `</${norm}>` : `<${norm}>`
  })
  s = s.replace(DISALLOWED_TAG_RE, '')
  return s
}

/** Strip formatting to plain text. */
export function richTextToPlain(input) {
  if (input == null) return input
  const s = String(input)
  if (!s) return ''
  return s.replace(/<\s*br\s*\/?>/gi, '\n').replace(ANY_TAG_RE, '')
}
