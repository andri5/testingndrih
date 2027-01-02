import { Router } from 'express'
import multer from 'multer'
import { authenticateToken } from '../middleware/auth.js'
import { requireQaWriter } from '../middleware/rbac.js'
import { rejectSqlInjection } from '../middleware/sqlInjectionGuard.js'
import {
  getHandler,
  updateHandler,
  moveHandler,
  deleteHandler,
  assigneesHandler,
  mineHandler,
  uploadAttachmentsHandler,
  deleteAttachmentHandler,
} from '../controllers/taskController.js'
import { MAX_FILE_BYTES } from '../services/taskAttachmentService.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 8 },
})

/** VIEWER can get; create/update/move/delete require a QA writer. */
router.use(authenticateToken)

router.get('/assignees', assigneesHandler)
router.get('/mine', mineHandler)
router.get('/:taskId', getHandler)
router.patch('/:taskId', requireQaWriter, rejectSqlInjection({ body: ['title', 'description'] }), updateHandler)
router.patch('/:taskId/move', requireQaWriter, moveHandler)
router.delete('/:taskId', requireQaWriter, deleteHandler)

router.post(
  '/:taskId/attachments',
  requireQaWriter,
  upload.array('files', 8),
  uploadAttachmentsHandler
)
router.delete('/:taskId/attachments/:attachmentId', requireQaWriter, deleteAttachmentHandler)

export default router
