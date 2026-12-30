import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { executionShareController } from '../controllers/executionShareController.js'
import { issueShareController } from '../controllers/issueShareController.js'
import { testRunShareController } from '../controllers/testRunShareController.js'
import { projectShareController } from '../controllers/projectShareController.js'
import { rejectSqlInjection } from '../middleware/sqlInjectionGuard.js'

const publicShareRoutes = Router()

const shareLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later' },
})

// Write action from an unauthenticated page → much tighter budget than the read endpoints.
const shareResolveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Terlalu banyak percobaan, coba lagi nanti' },
})

publicShareRoutes.get(
  '/shared-runs/:token',
  shareLimiter,
  executionShareController.publicGet
)

publicShareRoutes.get(
  '/shared-bugs/:token',
  shareLimiter,
  issueShareController.publicGet
)

publicShareRoutes.post(
  '/shared-bugs/:token/resolve',
  shareResolveLimiter,
  rejectSqlInjection({ body: ['developerName', 'resolutionNote'] }),
  issueShareController.publicResolve
)

publicShareRoutes.get(
  '/shared-test-runs/:token',
  shareLimiter,
  testRunShareController.publicGet
)

publicShareRoutes.get(
  '/shared-projects/:token',
  shareLimiter,
  projectShareController.publicGet
)

export default publicShareRoutes

