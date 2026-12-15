import * as testRunService from '../services/testRunService.js'
import * as testRunExportService from '../services/testRunExportService.js'

export async function createHandler(req, res, next) {
  try {
    const run = await testRunService.createTestRun(req.user.id, req.body || {})
    res.status(201).json({ success: true, run })
  } catch (error) {
    next(error)
  }
}

export async function listHandler(req, res, next) {
  try {
    const data = await testRunService.listTestRuns(req.user.id, {
      status: req.query.status,
      limit: req.query.limit,
      offset: req.query.offset,
      role: req.user.role,
    })
    res.json({ success: true, ...data })
  } catch (error) {
    next(error)
  }
}

export async function getHandler(req, res, next) {
  try {
    const run = await testRunService.getTestRun(req.user.id, req.params.id, {
      role: req.user.role,
    })
    const issues = await testRunService.listRelatedIssuesForRun(req.user.id, run)
    res.json({ success: true, run: { ...run, issues } })
  } catch (error) {
    next(error)
  }
}

export async function closeHandler(req, res, next) {
  try {
    const run = await testRunService.closeTestRun(req.user.id, req.params.id)
    res.json({ success: true, run })
  } catch (error) {
    next(error)
  }
}

export async function updateHandler(req, res, next) {
  try {
    const run = await testRunService.updateTestRun(
      req.user.id,
      req.params.id,
      req.body || {}
    )
    res.json({ success: true, run })
  } catch (error) {
    next(error)
  }
}

export async function deleteHandler(req, res, next) {
  try {
    const result = await testRunService.deleteTestRun(req.user.id, req.params.id)
    res.json({ success: true, ...result })
  } catch (error) {
    next(error)
  }
}

export async function updateItemHandler(req, res, next) {
  try {
    const run = await testRunService.updateTestRunItem(
      req.user.id,
      req.params.id,
      req.params.itemId,
      req.body || {}
    )
    const issues = await testRunService.listRelatedIssuesForRun(req.user.id, run)
    res.json({ success: true, run: { ...run, issues } })
  } catch (error) {
    next(error)
  }
}

export async function addItemsHandler(req, res, next) {
  try {
    const run = await testRunService.addCasesToRun(
      req.user.id,
      req.params.id,
      req.body?.scenarioIds || []
    )
    const issues = await testRunService.listRelatedIssuesForRun(req.user.id, run)
    res.json({ success: true, run: { ...run, issues } })
  } catch (error) {
    next(error)
  }
}

export async function removeItemHandler(req, res, next) {
  try {
    const run = await testRunService.removeRunItem(
      req.user.id,
      req.params.id,
      req.params.itemId
    )
    res.json({ success: true, run })
  } catch (error) {
    next(error)
  }
}

export async function startManualHandler(req, res, next) {
  try {
    const result = await testRunService.startItemManualChecklist(
      req.user.id,
      req.params.id,
      req.params.itemId
    )
    res.json({ success: true, ...result })
  } catch (error) {
    next(error)
  }
}

export async function retestItemHandler(req, res, next) {
  try {
    const run = await testRunService.retestRunItem(
      req.user.id,
      req.params.id,
      req.params.itemId
    )
    res.json({ success: true, run })
  } catch (error) {
    next(error)
  }
}

export async function retestFailedHandler(req, res, next) {
  try {
    const run = await testRunService.retestFailedItems(req.user.id, req.params.id)
    res.json({ success: true, run })
  } catch (error) {
    next(error)
  }
}

/** GET /api/test-runs/:id/export?format=pdf|excel */
export async function exportHandler(req, res, next) {
  try {
    const format = String(req.query.format || 'pdf').toLowerCase()
    const access = { role: req.user.role }
    if (format === 'excel' || format === 'xlsx') {
      const { buffer, filename } = await testRunExportService.buildTestRunExcel(
        req.user.id,
        req.params.id,
        access
      )
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      )
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      return res.send(Buffer.from(buffer))
    }

    if (format === 'pdf') {
      const { buffer, filename } = await testRunExportService.buildTestRunPdf(
        req.user.id,
        req.params.id,
        access
      )
      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      return res.send(Buffer.from(buffer))
    }

    const err = new Error('Unsupported format. Use format=pdf or format=excel')
    err.status = 400
    throw err
  } catch (error) {
    // Prefer JSON for clients that use responseType=blob
    const status = error.status || 500
    if (!res.headersSent) {
      return res.status(status).json({
        success: false,
        message: error.message || 'Export failed',
      })
    }
    next(error)
  }
}
