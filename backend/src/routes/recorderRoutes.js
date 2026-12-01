import { Router } from 'express'
import { recorderController } from '../controllers/recorderController.js'
import { authenticateToken } from '../middleware/auth.js'
import { requireQaWriter } from '../middleware/rbac.js'

const router = Router()

// Proxy page — no auth (recorder script inside uses localStorage token)
router.get('/proxy', recorderController.proxyPage)

// Asset proxy — no auth (proxies static/data resources for the proxied page)
router.get('/asset', recorderController.proxyAsset)

// Client-direct recording (private/internal target URLs unreachable from VPS)
router.get('/client-gate', recorderController.clientGate)
router.get('/inject.js', recorderController.injectScript)
router.options('/client-step/:scenarioId', recorderController.optionsClientStep)
router.post('/client-step/:scenarioId', recorderController.receiveClientStep)

router.use(authenticateToken)

router.get('/target-info', recorderController.getTargetInfo)
router.post('/start', requireQaWriter, recorderController.startRecording)
router.post('/stop', requireQaWriter, recorderController.stopRecording)
router.get('/status/:scenarioId', recorderController.getStatus)
router.post('/save/:scenarioId', requireQaWriter, recorderController.saveSteps)
router.post('/step/:scenarioId', requireQaWriter, recorderController.receiveStep)

export default router
