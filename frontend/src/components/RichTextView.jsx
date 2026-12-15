import { sanitizeRichHtml } from '../utils/richText'

/**
 * Safely render rich text (bold / italic / underline / line breaks).
 * HTML is sanitized to a strict whitelist before rendering.
 */
export default function RichTextView({ value, className = '', as: Tag = 'span' }) {
  const html = sanitizeRichHtml(value)
  if (!html) return null
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />
}
