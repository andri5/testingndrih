/**
 * Lightweight rich-text helpers (safe subset: bold / italic / underline + line breaks).
 * Storage format is an HTML subset; everything else is escaped/stripped to prevent XSS.
 */
const ALLOWED_TAGS = new Set(['b', 'strong', 'i', 'em', 'u', 'br'])
const BLOCK_TAGS = new Set(['div', 'p', 'li'])
const DROP_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'template', 'noscript'])

export function escapeHtml(text) {
  return String(text == null ? '' : text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function normalizeTag(tag) {
  return tag === 'strong' ? 'b' : tag === 'em' ? 'i' : tag
}

function walkHtml(node, out) {
  if (node.nodeType === 3) {
    out.push(escapeHtml(node.nodeValue || '').replace(/\r?\n/g, '<br>'))
    return
  }
  if (node.nodeType !== 1) return
  const tag = String(node.tagName || '').toLowerCase()
  if (DROP_TAGS.has(tag)) return
  if (tag === 'br') {
    out.push('<br>')
    return
  }
  if (ALLOWED_TAGS.has(tag)) {
    const t = normalizeTag(tag)
    out.push(`<${t}>`)
    node.childNodes.forEach((c) => walkHtml(c, out))
    out.push(`</${t}>`)
    return
  }
  if (BLOCK_TAGS.has(tag)) {
    node.childNodes.forEach((c) => walkHtml(c, out))
    out.push('<br>')
    return
  }
  node.childNodes.forEach((c) => walkHtml(c, out))
}

/** Sanitize arbitrary HTML into the safe rich-text subset. */
export function sanitizeRichHtml(input) {
  if (input == null) return ''
  const str = String(input)
  if (!str) return ''
  if (typeof document === 'undefined') return escapeHtml(str)
  const container = document.createElement('div')
  container.innerHTML = str
  const out = []
  container.childNodes.forEach((c) => walkHtml(c, out))
  return out
    .join('')
    .replace(/^(<br>)+/i, '')
    .replace(/(<br>)+$/i, '')
}

function walkText(node, out) {
  if (node.nodeType === 3) {
    out.push(node.nodeValue || '')
    return
  }
  if (node.nodeType !== 1) return
  const tag = String(node.tagName || '').toLowerCase()
  if (DROP_TAGS.has(tag)) return
  if (tag === 'br') {
    out.push('\n')
    return
  }
  node.childNodes.forEach((c) => walkText(c, out))
  if (BLOCK_TAGS.has(tag)) out.push('\n')
}

/** Strip formatting to plain text (for length checks, toasts, exports). */
export function richTextToPlain(input) {
  if (input == null) return ''
  const str = String(input)
  if (!str) return ''
  if (typeof document === 'undefined') {
    return str.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  }
  const container = document.createElement('div')
  container.innerHTML = str
  const out = []
  container.childNodes.forEach((c) => walkText(c, out))
  return out.join('')
}

export function isRichTextEmpty(input) {
  return richTextToPlain(input).trim() === ''
}
