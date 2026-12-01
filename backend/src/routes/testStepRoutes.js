import express from 'express'
import multer from 'multer'
import { authenticateToken } from '../middleware/auth.js'
import { requireQaWriter } from '../middleware/rbac.js'
import {
  createTestStepHandler,
  getTestStepsHandler,
  getTestStepHandler,
  updateTestStepHandler,
  deleteTestStepHandler,
  bulkDeleteStepsHandler,
  batchUpdateStepsHandler,
  reorderStepsHandler,
  getStepTypesHandler,
  validateStepHandler
} from '../controllers/testStepController.js'
import {
  uploadStepAttachmentsHandler,
  listStepAttachmentsHandler,
  deleteStepAttachmentHandler,
} from '../controllers/scenarioController.js'
import { MAX_FILE_BYTES } from '../services/scenarioAttachmentService.js'

const router = express.Router({ mergeParams: true })
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 8 },
})

// Apply authentication middleware to all routes
router.use(authenticateToken)

/**
 * Create a test step
 * POST /api/scenarios/:scenarioId/steps
 */
router.post('/', requireQaWriter, createTestStepHandler)

/**
 * Get all test steps for a scenario
 * GET /api/scenarios/:scenarioId/steps
 */
router.get('/', getTestStepsHandler)

/**
 * Reorder test steps (MUST BE BEFORE /:stepId routes)
 * PUT /api/scenarios/:scenarioId/steps/reorder
 */
router.put('/reorder', requireQaWriter, reorderStepsHandler)

/**
 * Bulk delete test steps
 * POST /api/scenarios/:scenarioId/steps/bulk-delete
 */
router.post('/bulk-delete', requireQaWriter, bulkDeleteStepsHandler)

/**
 * Batch update test steps (Batch Fix Mode)
 * PUT /api/scenarios/:scenarioId/steps/batch-update
 */
router.put('/batch-update', requireQaWriter, batchUpdateStepsHandler)

router.get('/:stepId/attachments', listStepAttachmentsHandler)
router.post(
  '/:stepId/attachments',
  requireQaWriter,
  upload.array('files', 8),
  uploadStepAttachmentsHandler
)
router.delete(
  '/:stepId/attachments/:attachmentId',
  requireQaWriter,
  deleteStepAttachmentHandler
)

/**
 * Get a single test step
 * GET /api/scenarios/:scenarioId/steps/:stepId
 */
router.get('/:stepId', getTestStepHandler)

/**
 * Update a test step
 * PUT /api/scenarios/:scenarioId/steps/:stepId
 */
router.put('/:stepId', requireQaWriter, updateTestStepHandler)

/**
 * Delete a test step
 * DELETE /api/scenarios/:scenarioId/steps/:stepId
 */
router.delete('/:stepId', requireQaWriter, deleteTestStepHandler)

export default router
