import { requireRole } from './requireRole.js'
import { ENV_ACCESS_ROLES, QA_WRITER_ROLES } from '../constants/roles.js'

/** Cases / steps / test runs / executions / bugs / import / recorder — not VIEWER */
export const requireQaWriter = requireRole(...QA_WRITER_ROLES)

/** Environments — ADMIN + LEAD only (USER/VIEWER have no env menu) */
export const requireEnvAccess = requireRole(...ENV_ACCESS_ROLES)
