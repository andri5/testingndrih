import { Router } from 'express'
import { authenticateToken } from '../middleware/auth.js'
import { requireQaWriter } from '../middleware/rbac.js'
import { rejectSqlInjection } from '../middleware/sqlInjectionGuard.js'
import {
  createHandler,
  listHandler,
  getHandler,
  closeHandler,
  updateHandler,
  deleteHandler,
  updateItemHandler,
  addItemsHandler,
  removeItemHandler,
  startManualHandler,
  retestItemHandler,
  retestFailedHandler,
  exportHandler,
} from '../controllers/testRunController.js'
import { testRunShareController } from '../controllers/testRunShareController.js'

const router = Router()
router.use(authenticateToken)

router.get('/', listHandler)
router.post(
  '/',
  requireQaWriter,
  rejectSqlInjection({ body: ['title', 'description'] }),
  createHandler
)
router.get('/:id/export', exportHandler)
router.post('/:id/share', requireQaWriter, testRunShareController.create)
router.get('/:id/shares', testRunShareController.list)
router.delete('/:id/shares/:shareId', requireQaWriter, testRunShareController.revoke)
router.get('/:id', getHandler)
router.patch(
  '/:id',
  requireQaWriter,
  rejectSqlInjection({ body: ['title', 'description'] }),
  updateHandler
)
router.delete('/:id', requireQaWriter, deleteHandler)
router.post('/:id/close', requireQaWriter, closeHandler)
router.post('/:id/retest-failed', requireQaWriter, retestFailedHandler)
router.post('/:id/items', requireQaWriter, addItemsHandler)
router.patch(
  '/:id/items/:itemId',
  requireQaWriter,
  rejectSqlInjection({ body: ['notes'] }),
  updateItemHandler
)
router.delete('/:id/items/:itemId', requireQaWriter, removeItemHandler)
router.post('/:id/items/:itemId/start-manual', requireQaWriter, startManualHandler)
router.post('/:id/items/:itemId/retest', requireQaWriter, retestItemHandler)

export default router
