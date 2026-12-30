import { ALL_MENU_KEYS, DEFAULT_USER_MENU_KEYS } from './menuPermissions.js'

/** Platform roles — keep in sync with frontend/src/constants/roles.js */
export const ASSIGNABLE_ROLES = ['ADMIN', 'LEAD', 'USER', 'VIEWER']

export const NON_ADMIN_ROLES = ['LEAD', 'USER', 'VIEWER']

/**
 * Access matrix (product intent):
 *
 * | Capability              | ADMIN | LEAD | USER | VIEWER |
 * |-------------------------|:-----:|:----:|:----:|:------:|
 * | Menus (preset)          | all   | QA+Env | QA  | QA view |
 * | Cases / folders / steps | R/W   | R/W  | R/W  | R      |
 * | Test runs / executions  | R/W   | R/W  | R/W  | R      |
 * | Bugs                    | R/W   | R/W  | R/W  | R      |
 * | Environments            | R/W   | R/W  | —    | —      |
 * | Advanced Tools          | R/W   | —    | —    | —      |
 * | Admin (/admin)          | R/W   | —    | —    | —      |
 */
export const QA_WRITER_ROLES = ['ADMIN', 'LEAD', 'USER']
export const ENV_ACCESS_ROLES = ['ADMIN', 'LEAD']
/** Can open team test runs / case detail belonging to other users (read-only for VIEWER). */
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
 * Recommended menus per role (ADMIN is always all menus).
 *
 * USER  — core Manual QA path
 * LEAD  — Manual QA + Environments (advanced Tools = ADMIN)
 * VIEWER — see cases/runs/reports
 */
export const ROLE_MENU_PRESETS = {
  ADMIN: [...ALL_MENU_KEYS],
  LEAD: [...LEAD_MENU_KEYS],
  USER: [...DEFAULT_USER_MENU_KEYS],
  VIEWER: ['dashboard', 'scenarios', 'test-runs', 'reports', 'issues', 'projects'],
}

export const ROLE_MENU_SUMMARY = {
  ADMIN: 'All menus + Admin (/admin)',
  LEAD: 'Dashboard, Cases, Test Runs, Reports, Bugs, Projects, Environments',
  USER: 'Dashboard, Cases, Test Runs, Reports, Bugs, Projects',
  VIEWER: 'Dashboard, Cases, Test Runs, Reports, Bugs, Projects read-only (no Tools)',
}

export function isAssignableRole(role) {
  return ASSIGNABLE_ROLES.includes(role)
}

/** Cases, runs, executions, bugs, import, recorder — writers only (not VIEWER). */
export function canMutateQa(role) {
  return QA_WRITER_ROLES.includes(role)
}

/** ADMIN / LEAD / VIEWER may read team runs and related case/step details. */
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

export function assertCanMutateBugs(role) {
  if (!canMutateBugs(role)) {
    throw Object.assign(new Error('Viewer is read-only and cannot create or edit bugs'), {
      status: 403,
    })
  }
}

/** Generic QA-writer gate for project/task mutations (same role set as bugs). */
export function assertCanMutateQa(role) {
  if (!canMutateQa(role)) {
    throw Object.assign(new Error('Viewer is read-only and cannot create or edit tasks'), {
      status: 403,
    })
  }
}

export function getRoleMenuPreset(role) {
  if (role === 'ADMIN') return [...ALL_MENU_KEYS]
  return ROLE_MENU_PRESETS[role] ? [...ROLE_MENU_PRESETS[role]] : [...DEFAULT_USER_MENU_KEYS]
}
