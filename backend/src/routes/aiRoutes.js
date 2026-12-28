import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { authenticateToken } from '../middleware/auth.js'
import {
  aiStatusHandler,
  chatHandler,
  explainFailureHandler,
  suggestLocatorHandler,
} from '../controllers/aiController.js'
import { isAiPowerUser } from '../services/aiAccess.js'

const router = Router()

const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: parseInt(process.env.AI_RATE_LIMIT_PER_HOUR || '30', 10),
  standardHeaders: true,
  legacyHeaders: false,
  // Power users (owner accounts) are exempt from the hourly per-user rate limit.
  skip: (req) => isAiPowerUser(req.user),
  keyGenerator: (req) => req.user?.id || req.ip,
  message: {
    success: false,
    code: 'AI_USER_HOURLY_LIMIT',
    message: 'Terlalu banyak permintaan AI per jam. Tunggu sebentar lalu coba lagi.',
  },
})

router.use(authenticateToken)

// Status check must not consume the hourly AI rate limit — the guide widget calls it on open.
router.get('/status', aiStatusHandler)

router.use(aiLimiter)

router.post('/chat', chatHandler)
router.post('/explain-failure', explainFailureHandler)
router.post('/suggest-locator', suggestLocatorHandler)

export default router
