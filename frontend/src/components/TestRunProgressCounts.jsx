/**
 * Colored Passed / Failed / Blocked / Skipped counts for test run progress.
 */
export default function TestRunProgressCounts({
  progress,
  showNotRun = false,
  showPercent = false,
  className = '',
}) {
  const p = progress || {}

  const parts = [
    {
      key: 'passed',
      value: p.passed || 0,
      label: 'Passed',
      className: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    },
    {
      key: 'failed',
      value: p.failed || 0,
      label: 'Failed',
      className: 'text-red-700 bg-red-50 border-red-200',
    },
    {
      key: 'blocked',
      value: p.blocked || 0,
      label: 'Blocked',
      className: 'text-amber-800 bg-amber-50 border-amber-200',
    },
    {
      key: 'skipped',
      value: p.skipped || 0,
      label: 'Skipped',
      className: 'text-slate-600 bg-slate-50 border-slate-200',
    },
  ]

  if (showNotRun) {
    parts.push({
      key: 'notRun',
      value: p.notRun || 0,
      label: 'Not run',
      className: 'text-ink-subtle bg-surface-muted border-surface-border',
    })
  }

  return (
    <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}>
      {parts.map((part) => (
        <span
          key={part.key}
          className={`inline-flex items-center rounded-full border px-2 py-0.5 font-semibold ${part.className}`}
        >
          {part.value} {part.label}
        </span>
      ))}
      {showPercent ? (
        <span className="font-medium text-ink-muted tabular-nums">{p.percentComplete || 0}%</span>
      ) : null}
    </span>
  )
}
