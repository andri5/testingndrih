import { prisma } from '../lib/prisma.js'
import { canReadTeamQa } from '../constants/roles.js'
import { startManualExecution } from './manualExecutionService.js'
import { ACTIVE_ISSUE_STATUSES, createManualIssue } from './issueService.js'

const ITEM_STATUSES = new Set(['NOT_RUN', 'PASSED', 'FAILED', 'BLOCKED', 'SKIPPED'])
const NOTES_REQUIRED = new Set(['FAILED', 'BLOCKED'])

function httpError(message, status = 400) {
  return Object.assign(new Error(message), { status })
}

function progressFromItems(items = []) {
  const total = items.length
  const counts = {
    notRun: 0,
    passed: 0,
    failed: 0,
    blocked: 0,
    skipped: 0,
  }
  for (const it of items) {
    if (it.status === 'PASSED') counts.passed++
    else if (it.status === 'FAILED') counts.failed++
    else if (it.status === 'BLOCKED') counts.blocked++
    else if (it.status === 'SKIPPED') counts.skipped++
    else counts.notRun++
  }
  const done = total - counts.notRun
  const percentComplete = total > 0 ? Math.round((done / total) * 100) : 0
  return { total, done, percentComplete, ...counts }
}

const itemInclude = {
  scenario: {
    select: {
      id: true,
      name: true,
      scenarioCode: true,
      priority: true,
      caseType: true,
      polarity: true,
      steps: true,
      url: true,
      folderId: true,
      folder: { select: { id: true, name: true } },
      owner: { select: { id: true, name: true, email: true } },
    },
  },
  assignee: { select: { id: true, name: true, email: true } },
}

const runDetailInclude = {
  createdBy: { select: { id: true, name: true, email: true } },
  items: {
    orderBy: { sortOrder: 'asc' },
    include: itemInclude,
  },
}

async function getOwnedRun(userId, runId) {
  const run = await prisma.testRun.findFirst({
    where: { id: runId, createdById: userId },
    include: runDetailInclude,
  })
  if (!run) throw httpError('Test run not found', 404)
  return run
}

async function getAccessibleRun(userId, runId, role) {
  if (canReadTeamQa(role)) {
    const run = await prisma.testRun.findFirst({
      where: { id: runId },
      include: runDetailInclude,
    })
    if (!run) throw httpError('Test run not found', 404)
    return run
  }
  return getOwnedRun(userId, runId)
}

function withProgress(run) {
  const progress = progressFromItems(run.items || [])
  return { ...run, progress }
}

export async function createTestRun(userId, data = {}) {
  const title = String(data.title || '').trim()
  if (!title) throw httpError('Title is required')

  const scenarioIds = [...new Set((data.scenarioIds || []).filter(Boolean))]
  if (!scenarioIds.length) throw httpError('Select at least one test case')

  const owned = await prisma.scenario.findMany({
    where: { userId, id: { in: scenarioIds } },
    select: { id: true, ownerId: true },
  })
  if (owned.length !== scenarioIds.length) {
    throw httpError('One or more scenarios were not found', 404)
  }

  const assigneeId = data.assigneeId || null
  if (assigneeId) {
    const user = await prisma.user.findFirst({
      where: { id: assigneeId, isActive: true },
      select: { id: true },
    })
    if (!user) throw httpError('Assignee not found', 404)
  }

  const byId = Object.fromEntries(owned.map((s) => [s.id, s]))

  const run = await prisma.testRun.create({
    data: {
      title,
      description: data.description ? String(data.description).trim() : null,
      createdById: userId,
      items: {
        create: scenarioIds.map((scenarioId, idx) => ({
          scenarioId,
          sortOrder: idx,
          assigneeId: assigneeId || byId[scenarioId]?.ownerId || userId,
        })),
      },
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      items: { orderBy: { sortOrder: 'asc' }, include: itemInclude },
    },
  })

  return withProgress(run)
}

export async function listTestRuns(userId, { status, limit = 20, offset = 0, role } = {}) {
  const where = canReadTeamQa(role) ? {} : { createdById: userId }
  if (status === 'OPEN' || status === 'CLOSED') where.status = status

  const take = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100)
  const skip = Math.max(parseInt(offset, 10) || 0, 0)

  const [rows, total] = await Promise.all([
    prisma.testRun.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take,
      skip,
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        items: { select: { status: true } },
        _count: { select: { items: true } },
      },
    }),
    prisma.testRun.count({ where }),
  ])

  const runs = rows.map((r) => {
    const progress = progressFromItems(r.items)
    const { items, ...rest } = r
    return { ...rest, progress }
  })

  return { runs, total, limit: take, offset: skip }
}

export async function getTestRun(userId, runId, { role } = {}) {
  return withProgress(await getAccessibleRun(userId, runId, role))
}

/**
 * Bugs/issues linked to cases (or checklist executions) in this test run.
 * Scoped to the run owner's bugs so VIEWER/LEAD still see the author's reports.
 */
export async function listRelatedIssuesForRun(userId, run) {
  const items = run?.items || []
  const scenarioIds = [
    ...new Set(items.map((i) => i.scenarioId || i.scenario?.id).filter(Boolean)),
  ]
  const executionIds = [...new Set(items.map((i) => i.executionId).filter(Boolean))]

  if (!scenarioIds.length && !executionIds.length) return []

  const or = []
  if (scenarioIds.length) or.push({ scenarioId: { in: scenarioIds } })
  if (executionIds.length) or.push({ executionId: { in: executionIds } })

  const ownerId = run.createdById || userId
  const issues = await prisma.issue.findMany({
    where: {
      userId: ownerId,
      OR: or,
      // Archived (closed & shelved) bugs stay out of run reports and share links.
      archivedAt: null,
    },
    include: {
      scenario: { select: { id: true, name: true, scenarioCode: true } },
      attachments: {
        orderBy: { createdAt: 'asc' },
        take: 8,
        select: {
          id: true,
          filename: true,
          originalName: true,
          mimeType: true,
          size: true,
          url: true,
        },
      },
    },
    orderBy: [{ status: 'asc' }, { severity: 'desc' }, { createdAt: 'desc' }],
  })

  return issues.map((issue) => ({
    id: issue.id,
    title: issue.title,
    description: issue.description || null,
    status: issue.status,
    severity: issue.severity,
    source: issue.source || 'AUTO',
    stepNumber: issue.stepNumber ?? null,
    createdAt: issue.createdAt,
    scenario: issue.scenario
      ? {
          id: issue.scenario.id,
          name: issue.scenario.name,
          scenarioCode: issue.scenario.scenarioCode || null,
        }
      : null,
    attachments: issue.attachments || [],
  }))
}

export async function closeTestRun(userId, runId) {
  const run = await getOwnedRun(userId, runId)
  if (run.status === 'CLOSED') return withProgress(run)

  const updated = await prisma.testRun.update({
    where: { id: runId },
    data: { status: 'CLOSED', closedAt: new Date() },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      items: { orderBy: { sortOrder: 'asc' }, include: itemInclude },
    },
  })
  return withProgress(updated)
}

/**
 * Update run metadata (title / description). Owner only; allowed OPEN or CLOSED.
 */
export async function updateTestRun(userId, runId, payload = {}) {
  await getOwnedRun(userId, runId)

  const data = {}
  if (payload.title !== undefined) {
    const title = String(payload.title || '').trim()
    if (!title) throw httpError('Title is required')
    data.title = title
  }
  if (payload.description !== undefined) {
    const desc = payload.description == null ? '' : String(payload.description).trim()
    data.description = desc || null
  }
  if (!Object.keys(data).length) throw httpError('No fields to update')

  const updated = await prisma.testRun.update({
    where: { id: runId },
    data,
    include: runDetailInclude,
  })
  return withProgress(updated)
}

/**
 * Delete an entire test run. Owner only; OPEN or CLOSED.
 */
export async function deleteTestRun(userId, runId) {
  await getOwnedRun(userId, runId)
  await prisma.testRun.delete({ where: { id: runId } })
  return { deleted: true, id: runId }
}

export async function updateTestRunItem(userId, runId, itemId, payload = {}) {
  const run = await getOwnedRun(userId, runId)
  if (run.status === 'CLOSED') {
    throw httpError('Test run is closed (sealed). Results cannot be changed.', 400)
  }

  const item = run.items.find((i) => i.id === itemId)
  if (!item) throw httpError('Run item not found', 404)

  const data = {}
  let nextStatus = null
  if (payload.status != null) {
    const status = String(payload.status).toUpperCase()
    if (!ITEM_STATUSES.has(status)) {
      throw httpError('status must be NOT_RUN, PASSED, FAILED, BLOCKED, or SKIPPED')
    }
    data.status = status
    nextStatus = status
    const notes = payload.notes != null ? String(payload.notes).trim() : item.notes || ''
    if (NOTES_REQUIRED.has(status) && !notes) {
      throw httpError(`Notes are required when marking as ${status}`)
    }
    if (payload.notes != null) data.notes = notes || null
  } else if (payload.notes != null) {
    data.notes = String(payload.notes).trim() || null
  }

  if (payload.assigneeId !== undefined) {
    if (payload.assigneeId === null || payload.assigneeId === '') {
      data.assigneeId = null
    } else {
      const user = await prisma.user.findFirst({
        where: { id: payload.assigneeId, isActive: true },
        select: { id: true },
      })
      if (!user) throw httpError('Assignee not found', 404)
      data.assigneeId = user.id
    }
  }

  await prisma.testRunItem.update({ where: { id: itemId }, data })

  // Auto-record Fail/Blocked results in Bug Management (deduped per run item).
  const isFailure = nextStatus === 'FAILED' || nextStatus === 'BLOCKED'
  if (isFailure) {
    try {
      const dedupOr = []
      if (item.executionId) dedupOr.push({ executionId: item.executionId })
      dedupOr.push({ description: { contains: `Test Run ID: ${runId}` } })
      const existing = await prisma.issue.findFirst({
        where: {
          userId,
          scenarioId: item.scenarioId,
          status: { in: ACTIVE_ISSUE_STATUSES },
          OR: dedupOr,
        },
        select: { id: true },
      })
      if (!existing) {
        const noteText = String(data.notes ?? item.notes ?? '').trim()
        const scenarioName = item.scenario?.name || 'case'
        const label = nextStatus === 'FAILED' ? 'failed' : 'blocked'
        await createManualIssue(userId, {
          title: `Test run ${label}: ${scenarioName} · ${run.title}`,
          description: [
            noteText ? `Notes: ${noteText}` : null,
            `Test Run: ${run.title}`,
            `Test Run ID: ${runId}`,
            item.scenario?.scenarioCode ? `Case: ${item.scenario.scenarioCode}` : null,
            `Status: ${nextStatus}`,
            'Source: TEST_RUN result',
          ]
            .filter(Boolean)
            .join('\n'),
          severity: nextStatus === 'FAILED' ? 'HIGH' : 'MEDIUM',
          scenarioId: item.scenarioId,
          executionId: item.executionId || undefined,
          source: 'AUTO',
        })
      }
    } catch (err) {
      // Bug creation must not block saving the run result (e.g., read-only role).
      console.warn('Test run auto-issue skipped:', err.message)
    }
  }

  return withProgress(await getOwnedRun(userId, runId))
}

export async function addCasesToRun(userId, runId, scenarioIds = []) {
  const run = await getOwnedRun(userId, runId)
  if (run.status === 'CLOSED') throw httpError('Test run is closed', 400)

  const ids = [...new Set((scenarioIds || []).filter(Boolean))]
  if (!ids.length) throw httpError('No scenarios provided')

  const owned = await prisma.scenario.findMany({
    where: { userId, id: { in: ids } },
    select: { id: true, ownerId: true },
  })
  if (!owned.length) throw httpError('No valid scenarios', 404)

  const existing = new Set(run.items.map((i) => i.scenarioId))
  const toAdd = owned.filter((s) => !existing.has(s.id))
  if (!toAdd.length) return withProgress(run)

  const startOrder = run.items.length
  await prisma.testRunItem.createMany({
    data: toAdd.map((s, idx) => ({
      testRunId: runId,
      scenarioId: s.id,
      sortOrder: startOrder + idx,
      assigneeId: s.ownerId || userId,
    })),
  })

  return withProgress(await getOwnedRun(userId, runId))
}

export async function removeRunItem(userId, runId, itemId) {
  const run = await getOwnedRun(userId, runId)
  if (run.status === 'CLOSED') throw httpError('Test run is closed', 400)
  const item = run.items.find((i) => i.id === itemId)
  if (!item) throw httpError('Run item not found', 404)
  await prisma.testRunItem.delete({ where: { id: itemId } })
  return withProgress(await getOwnedRun(userId, runId))
}

const RETESTABLE = new Set(['PASSED', 'FAILED', 'BLOCKED', 'SKIPPED'])

/**
 * Reset one item to NOT_RUN for another attempt inside the same OPEN run.
 */
export async function retestRunItem(userId, runId, itemId) {
  const run = await getOwnedRun(userId, runId)
  if (run.status === 'CLOSED') {
    throw httpError('Test run is closed (sealed). Retest is not allowed.', 400)
  }

  const item = run.items.find((i) => i.id === itemId)
  if (!item) throw httpError('Run item not found', 404)
  if (!RETESTABLE.has(item.status)) {
    throw httpError('Only cases with a result can be retested', 400)
  }

  await prisma.testRunItem.update({
    where: { id: itemId },
    data: {
      status: 'NOT_RUN',
      notes: null,
      executionId: null,
      attemptCount: (item.attemptCount || 1) + 1,
      lastRetestAt: new Date(),
    },
  })

  return withProgress(await getOwnedRun(userId, runId))
}

/**
 * Retest all FAILED and BLOCKED items in an OPEN run.
 */
export async function retestFailedItems(userId, runId) {
  const run = await getOwnedRun(userId, runId)
  if (run.status === 'CLOSED') {
    throw httpError('Test run is closed (sealed). Retest is not allowed.', 400)
  }

  const targets = run.items.filter(
    (i) => i.status === 'FAILED' || i.status === 'BLOCKED'
  )
  if (!targets.length) {
    throw httpError('No failed or blocked cases to retest', 400)
  }

  const now = new Date()
  await prisma.$transaction(
    targets.map((item) =>
      prisma.testRunItem.update({
        where: { id: item.id },
        data: {
          status: 'NOT_RUN',
          notes: null,
          executionId: null,
          attemptCount: (item.attemptCount || 1) + 1,
          lastRetestAt: now,
        },
      })
    )
  )

  return withProgress(await getOwnedRun(userId, runId))
}

/**
 * Start (or resume) a manual checklist for a run item and link executionId.
 */
export async function startItemManualChecklist(userId, runId, itemId) {
  const run = await getOwnedRun(userId, runId)
  if (run.status === 'CLOSED') throw httpError('Test run is closed', 400)
  const item = run.items.find((i) => i.id === itemId)
  if (!item) throw httpError('Run item not found', 404)

  const stepCount = await prisma.testStep.count({
    where: { scenarioId: item.scenarioId },
  })
  if (!stepCount) {
    throw httpError(
      'Checklist tidak bisa dimulai: case ini belum punya step. Tambah step di case dulu.',
      400
    )
  }

  try {
    const started = await startManualExecution(userId, item.scenarioId)
    await prisma.testRunItem.update({
      where: { id: itemId },
      data: { executionId: started.execution.id, status: 'NOT_RUN' },
    })
    return {
      run: withProgress(await getOwnedRun(userId, runId)),
      execution: started.execution,
      scenarioId: item.scenarioId,
    }
  } catch (err) {
    if (err.status === 409) {
      // Already running — link existing if possible
      const active = await prisma.execution.findFirst({
        where: {
          userId,
          scenarioId: item.scenarioId,
          testType: 'MANUAL',
          status: 'RUNNING',
        },
        select: { id: true },
      })
      if (active) {
        await prisma.testRunItem.update({
          where: { id: itemId },
          data: { executionId: active.id },
        })
      }
      return {
        run: withProgress(await getOwnedRun(userId, runId)),
        execution: active ? { id: active.id } : null,
        scenarioId: item.scenarioId,
        resumed: true,
      }
    }
    throw err
  }
}

export async function bulkAssignScenarioOwner(userId, scenarioIds = [], ownerId) {
  const ids = [...new Set((scenarioIds || []).filter(Boolean))]
  if (!ids.length) throw httpError('No scenarios selected')
  if (!ownerId) throw httpError('ownerId is required')

  const owner = await prisma.user.findFirst({
    where: { id: ownerId, isActive: true },
    select: { id: true, name: true, email: true },
  })
  if (!owner) throw httpError('Owner not found', 404)

  const owned = await prisma.scenario.findMany({
    where: { userId, id: { in: ids } },
    select: { id: true, ownerId: true },
  })
  if (!owned.length) throw httpError('No scenarios found', 404)

  await prisma.scenario.updateMany({
    where: { userId, id: { in: owned.map((s) => s.id) } },
    data: { ownerId: owner.id },
  })

  // Audit each change
  const auditRows = owned
    .filter((s) => s.ownerId !== owner.id)
    .map((s) => ({
      scenarioId: s.id,
      userId,
      action: 'update',
      field: 'ownerId',
      oldValue: s.ownerId || null,
      newValue: owner.id,
    }))
  if (auditRows.length) {
    await prisma.scenarioAuditLog.createMany({ data: auditRows })
  }

  return { updated: owned.length, owner }
}
