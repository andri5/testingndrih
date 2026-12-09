import express from 'express'
import { authenticateToken } from '../middleware/auth.js'
import { requireQaWriter } from '../middleware/rbac.js'
import { rejectSqlInjection } from '../middleware/sqlInjectionGuard.js'
import {
  listFoldersHandler,
  createFolderHandler,
  updateFolderHandler,
  deleteFolderHandler,
} from '../controllers/scenarioFolderController.js'

const router = express.Router()

router.use(authenticateToken)

router.get('/', listFoldersHandler)
router.post(
  '/',
  requireQaWriter,
  rejectSqlInjection({ body: ['name'] }),
  createFolderHandler
)
router.patch(
  '/:id',
  requireQaWriter,
  rejectSqlInjection({ body: ['name'] }),
  updateFolderHandler
)
router.delete('/:id', requireQaWriter, deleteFolderHandler)

export default router
