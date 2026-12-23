/** Test-case board (Cases page) — "Group by" options and column definitions. */

export const CASE_BOARD_GROUPS = [
  { value: 'priority', label: 'Priority' },
  { value: 'caseType', label: 'Type' },
  { value: 'folder', label: 'Folder' },
]

export const CASE_PRIORITY_COLUMNS = [
  {
    key: 'CRITICAL',
    label: 'Critical',
    dotClass: 'bg-[#DC2626]',
    columnClass: 'border-[#EF4444]/45',
    headerClass: 'text-[#991B1B]',
  },
  {
    key: 'HIGH',
    label: 'High',
    dotClass: 'bg-[#D97706]',
    columnClass: 'border-[#F59E0B]/45',
    headerClass: 'text-[#92400E]',
  },
  {
    key: 'MEDIUM',
    label: 'Medium',
    dotClass: 'bg-brand',
    columnClass: 'border-brand/25',
    headerClass: 'text-brand-ink',
  },
  {
    key: 'LOW',
    label: 'Low',
    dotClass: 'bg-accent',
    columnClass: 'border-accent/30',
    headerClass: 'text-accent-ink',
  },
]

export const CASE_TYPE_COLUMNS = [
  {
    key: 'Functional',
    label: 'Functional',
    dotClass: 'bg-brand',
    columnClass: 'border-brand/25',
    headerClass: 'text-brand-ink',
  },
  {
    key: 'Regression',
    label: 'Regression',
    dotClass: 'bg-[#D97706]',
    columnClass: 'border-[#F59E0B]/45',
    headerClass: 'text-[#92400E]',
  },
  {
    key: 'Smoke',
    label: 'Smoke',
    dotClass: 'bg-accent',
    columnClass: 'border-accent/30',
    headerClass: 'text-accent-ink',
  },
  {
    key: 'Other',
    label: 'Other',
    dotClass: 'bg-ink-subtle',
    columnClass: 'border-surface-border',
    headerClass: 'text-ink-muted',
  },
]

/** Virtual column key for cases without a folder (Group by = Folder). */
export const CASE_UNFILED_KEY = '__unfiled__'

export const CASE_UNFILED_COLUMN = {
  key: CASE_UNFILED_KEY,
  label: 'Tanpa folder',
  dotClass: 'bg-ink-subtle',
  columnClass: 'border-surface-border',
  headerClass: 'text-ink-muted',
}

export const CASE_FOLDER_DOT_CLASS = 'bg-brand'
export const CASE_FOLDER_COLUMN_CLASS = 'border-brand/25'
