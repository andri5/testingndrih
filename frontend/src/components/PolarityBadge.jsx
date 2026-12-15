/**
 * Small chip for scenario polarity: Positif (happy path) vs Negatif (error/invalid path).
 */
export default function PolarityBadge({ polarity, className = '' }) {
  const value = String(polarity || 'POSITIVE').toUpperCase()
  const isNegative = value === 'NEGATIVE'
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide border whitespace-nowrap ${
        isNegative
          ? 'border-amber-300 bg-amber-50 text-amber-800'
          : 'border-emerald-300 bg-emerald-50 text-emerald-800'
      } ${className}`}
      title={
        isNegative
          ? 'Skenario negatif (error / invalid path)'
          : 'Skenario positif (happy path)'
      }
    >
      {isNegative ? 'Negatif' : 'Positif'}
    </span>
  )
}
