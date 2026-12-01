import { ALL_MENU_KEYS, DEFAULT_USER_MENU_KEYS } from './menuPermissions'

/** Platform roles — keep in sync with backend/src/constants/roles.js */
export const ASSIGNABLE_ROLES = ['ADMIN', 'LEAD', 'USER', 'VIEWER']

export const NON_ADMIN_ROLES = ['LEAD', 'USER', 'VIEWER']

/**
 * Access matrix (keep in sync with backend/src/constants/roles.js):
 * ADMIN = full · LEAD = QA write + Environments · USER = QA write · VIEWER = QA read-only
 */
export const QA_WRITER_ROLES = ['ADMIN', 'LEAD', 'USER']
export const ENV_ACCESS_ROLES = ['ADMIN', 'LEAD']
export const TEAM_READER_ROLES = ['ADMIN', 'LEAD', 'VIEWER']

export const ROLE_DEFINITIONS = [
  {
    key: 'ADMIN',
    label: 'Admin',
    description:
      'Full platform access: all menus, plus Admin (/admin) for users, menus, integrations.',
  },
  {
    key: 'LEAD',
    label: 'QA Lead',
    description:
      'Manual QA lead: Cases, Test Runs, Reports, Bugs, Environments. Advanced Tools stay Admin-only.',
  },
  {
    key: 'USER',
    label: 'Tester',
    description:
      'Day-to-day Manual QA: Cases, Test Runs, Reports, Bugs.',
  },
  {
    key: 'VIEWER',
    label: 'Viewer',
    description:
      'Read-focused: Dashboard, Cases, Test Runs, Reports, Bugs (view only) — follow progress without Tools.',
  },
]

/** LEAD = Manual QA core + Environments (Tools suites remain ADMIN-only in routes). */
const LEAD_MENU_KEYS = [...DEFAULT_USER_MENU_KEYS, 'environments']

/**
 * Recommended sidebar menus per role (Settings remains available to everyone).
 * Keep in sync with backend/src/constants/roles.js
 */
export const ROLE_MENU_PRESETS = {
  ADMIN: [...ALL_MENU_KEYS],
  LEAD: [...LEAD_MENU_KEYS],
  USER: [...DEFAULT_USER_MENU_KEYS],
  VIEWER: ['dashboard', 'scenarios', 'test-runs', 'reports', 'issues'],
}

export const ROLE_MENU_SUMMARY = {
  ADMIN: 'All menus + Admin (/admin)',
  LEAD: 'Dashboard, Cases, Test Runs, Reports, Bugs, Environments',
  USER: 'Dashboard, Cases, Test Runs, Reports, Bugs',
  VIEWER: 'Dashboard, Cases, Test Runs, Reports, Bugs read-only (no Tools)',
}

/** Cases, runs, executions, bugs, import, recorder — not VIEWER. */
export function canMutateQa(role) {
  return QA_WRITER_ROLES.includes(role)
}

/** ADMIN / LEAD / VIEWER may open team test runs and related case details. */
export function canReadTeamQa(role) {
  return TEAM_READER_ROLES.includes(role)
}

/** VIEWER may browse Bugs but cannot create / edit / attach / share. */
export function canMutateBugs(role) {
  return canMutateQa(role)
}

export function canMutateEnvironments(role) {
  return ENV_ACCESS_ROLES.includes(role)
}

export function getRoleMenuPreset(role) {
  if (role === 'ADMIN') return [...ALL_MENU_KEYS]
  return ROLE_MENU_PRESETS[role]
    ? [...ROLE_MENU_PRESETS[role]]
    : [...DEFAULT_USER_MENU_KEYS]
}

export function roleLabel(role) {
  return ROLE_DEFINITIONS.find((r) => r.key === role)?.label || role
}

export function roleBadgeClass(role) {
  if (role === 'ADMIN') return 'bg-brand-soft text-brand'
  if (role === 'LEAD') return 'bg-[#0F766E]/15 text-[#5EEAD4] border border-[#0F766E]/25'
  if (role === 'VIEWER') return 'bg-[#2D2D2F] text-[#A0A0A4] border border-[#3D3D3F]'
  return 'bg-surface-muted text-ink-muted'
}
