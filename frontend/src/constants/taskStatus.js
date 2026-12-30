/** Task board statuses — keep in sync with backend `TaskStatus` enum. */

export const TASK_STATUSES = [
  {
    value: 'BACKLOG',
    label: 'Backlog',
    dotClass: 'bg-slate-400',
    columnClass: 'border-slate-300',
    headerClass: 'text-slate-600',
    badgeClass: 'border-slate-300 bg-slate-50 text-slate-600',
  },
  {
    value: 'TODO',
    label: 'To Do',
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
    value: 'IN_REVIEW',
    label: 'In Review',
    dotClass: 'bg-[#7C3AED]',
    columnClass: 'border-[#8B5CF6]/45',
    headerClass: 'text-[#5B21B6]',
    badgeClass: 'border-[#8B5CF6]/45 bg-[#F5F3FF] text-[#5B21B6]',
  },
  {
    value: 'DONE',
    label: 'Done',
    dotClass: 'bg-accent',
    columnClass: 'border-accent/30',
    headerClass: 'text-accent-ink',
    badgeClass: 'border-accent/30 bg-accent-soft text-accent-ink',
  },
]

export const TASK_STATUS_VALUES = TASK_STATUSES.map((s) => s.value)

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']

export const TASK_PRIORITY_META = {
  LOW: { label: 'Low', badgeClass: 'border-slate-300 bg-slate-50 text-slate-600' },
  MEDIUM: { label: 'Medium', badgeClass: 'border-brand/25 bg-brand-soft text-brand-ink' },
  HIGH: { label: 'High', badgeClass: 'border-[#F59E0B]/45 bg-[#FFFBEB] text-[#92400E]' },
  CRITICAL: { label: 'Critical', badgeClass: 'border-[#DC2626]/40 bg-[#FEF2F2] text-[#991B1B]' },
}

export function taskStatusMeta(value) {
  const key = String(value || '').toUpperCase()
  return TASK_STATUSES.find((s) => s.value === key) || TASK_STATUSES[0]
}

export function taskStatusLabel(value) {
  return taskStatusMeta(value).label
}

export function taskPriorityMeta(value) {
  const key = String(value || '').toUpperCase()
  return TASK_PRIORITY_META[key] || TASK_PRIORITY_META.MEDIUM
}
