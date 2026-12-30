import { Router } from 'express'
import multer from 'multer'
import { authenticateToken } from '../middleware/auth.js'
import { requireQaWriter } from '../middleware/rbac.js'
import { rejectSqlInjection } from '../middleware/sqlInjectionGuard.js'
import {
  listHandler,
  getHandler,
  createHandler,
  updateHandler,
  moveHandler,
  assigneesHandler,
  archiveClosedHandler,
  uploadAttachmentsHandler,
  deleteAttachmentHandler,
} from '../controllers/issueController.js'
import { issueShareController } from '../controllers/issueShareController.js'
import { MAX_FILE_BYTES } from '../services/issueAttachmentService.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 8 },
})

/** VIEWER can list/get; create/update/attach/share require a QA writer. */
router.use(authenticateToken)

router.get('/', rejectSqlInjection({ query: ['q'] }), listHandler)
router.post(
  '/',
  requireQaWriter,
  rejectSqlInjection({ body: ['title', 'description'] }),
  createHandler
)
/** Board helpers — must stay above `/:issueId`. */
router.get('/assignees', assigneesHandler)
router.post('/archive-closed', requireQaWriter, archiveClosedHandler)
router.get('/:issueId', getHandler)
router.patch(
  '/:issueId',
  requireQaWriter,
  rejectSqlInjection({ body: ['title', 'description'] }),
  updateHandler
)
router.patch('/:issueId/move', requireQaWriter, moveHandler)

router.post(
  '/:issueId/attachments',
  requireQaWriter,
  upload.array('files', 8),
  uploadAttachmentsHandler
)
router.delete(
  '/:issueId/attachments/:attachmentId',
  requireQaWriter,
  deleteAttachmentHandler
)

router.post('/:issueId/share', requireQaWriter, issueShareController.create)
router.get('/:issueId/shares', issueShareController.list)
router.delete('/:issueId/shares/:shareId', requireQaWriter, issueShareController.revoke)

export default router
