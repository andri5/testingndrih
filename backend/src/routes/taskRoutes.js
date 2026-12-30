import { Router } from 'express'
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
} from '../controllers/taskController.js'

const router = Router()

/** VIEWER can get; create/update/move/delete require a QA writer. */
router.use(authenticateToken)

router.get('/assignees', assigneesHandler)
router.get('/mine', mineHandler)
router.get('/:taskId', getHandler)
router.patch('/:taskId', requireQaWriter, rejectSqlInjection({ body: ['title', 'description'] }), updateHandler)
router.patch('/:taskId/move', requireQaWriter, moveHandler)
router.delete('/:taskId', requireQaWriter, deleteHandler)

export default router
