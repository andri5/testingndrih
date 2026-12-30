import { Router } from 'express'
import { authenticateToken } from '../middleware/auth.js'
import { requireQaWriter } from '../middleware/rbac.js'
import { rejectSqlInjection } from '../middleware/sqlInjectionGuard.js'
import {
  listHandler,
  getHandler,
  createHandler,
  updateHandler,
  deleteHandler,
} from '../controllers/projectController.js'
import { listHandler as listTasksHandler, createHandler as createTaskHandler } from '../controllers/taskController.js'
import { projectShareController } from '../controllers/projectShareController.js'

const router = Router()

/** VIEWER can list/get; create/update/delete require a QA writer. */
router.use(authenticateToken)

router.get('/', listHandler)
router.post('/', requireQaWriter, rejectSqlInjection({ body: ['name', 'description'] }), createHandler)

/** Board tasks nested under a project — must stay above `/:projectId`. */
router.get('/:projectId/tasks', listTasksHandler)
router.post('/:projectId/tasks', requireQaWriter, rejectSqlInjection({ body: ['title', 'description'] }), createTaskHandler)

/** Board share links — must stay above `/:projectId`. */
router.post('/:projectId/share', requireQaWriter, projectShareController.create)
router.get('/:projectId/shares', projectShareController.list)
router.delete('/:projectId/shares/:shareId', requireQaWriter, projectShareController.revoke)

router.get('/:projectId', getHandler)
router.patch('/:projectId', requireQaWriter, rejectSqlInjection({ body: ['name', 'description'] }), updateHandler)
router.delete('/:projectId', requireQaWriter, deleteHandler)

export default router
