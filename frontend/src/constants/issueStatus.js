/** Bug board statuses — keep in sync with backend `IssueStatus` enum. */

export const ISSUE_STATUSES = [
  {
    value: 'OPEN',
    label: 'Open',
    dotClass: 'bg-brand',
    columnClass: 'border-brand/25',
    headerClass: 'text-brand-ink',
    badgeClass: 'border-brand/25 bg-brand-soft text-brand-ink',
  },
  {
    value: 'IN_PROGRESS',
    label: 'In Progress',
    dotClass: 'bg-[#D97706]',
    columnClass: 'border-[#F59E0B]/45',
    headerClass: 'text-[#92400E]',
    badgeClass: 'border-[#F59E0B]/45 bg-[#FFFBEB] text-[#92400E]',
  },
  {
    value: 'RESOLVED',
    label: 'Resolved',
    dotClass: 'bg-[#059669]',
    columnClass: 'border-[#10B981]/45',
    headerClass: 'text-[#065F46]',
    badgeClass: 'border-[#10B981]/45 bg-[#ECFDF5] text-[#065F46]',
  },
  {
    value: 'CLOSED',
    label: 'Closed',
    dotClass: 'bg-accent',
    columnClass: 'border-accent/30',
    headerClass: 'text-accent-ink',
    badgeClass: 'border-accent/30 bg-accent-soft text-accent-ink',
  },
]

export const ISSUE_STATUS_VALUES = ISSUE_STATUSES.map((s) => s.value)

/** Bugs that still need attention (dashboard widget). */
export const OPEN_ISSUE_STATUSES = ['OPEN', 'IN_PROGRESS']

export function issueStatusMeta(value) {
  const key = String(value || '').toUpperCase()
  return ISSUE_STATUSES.find((s) => s.value === key) || ISSUE_STATUSES[0]
}

export function issueStatusLabel(value) {
  return issueStatusMeta(value).label
}
