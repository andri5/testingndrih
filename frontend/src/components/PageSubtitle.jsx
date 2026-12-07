/** Page header lead text. Wrap key phrases in **double asterisks** to highlight them. */
export default function PageSubtitle({ children, className = '' }) {
  const parts = typeof children === 'string' ? children.split(/\*\*(.+?)\*\*/g) : [children]
  return (
    <p className={`page-subtitle ${className}`.trim()}>
      {parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
    </p>
  )
}
