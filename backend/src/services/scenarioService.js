import { prisma } from '../lib/prisma.js'
import { canReadTeamQa } from '../constants/roles.js'
import {
  assertFolderBelongsToUser,
  collectDescendantIds,
} from './scenarioFolderService.js'
import { allocateScenarioCode } from '../utils/scenarioCode.js'
import { sanitizeRichText } from '../utils/richText.js'

export const STUCK_EXECUTION_MINUTES = 15

export function withLiveStepCount(scenario) {
  const count = scenario._count?.testSteps ?? scenario.steps ?? 0
  const { _count, ...rest } = scenario
  return { ...rest, steps: count, stepCount: count }
}

/**
 * Create a new scenario
 */
function normalizeScenarioUrl(url) {
  const trimmed = String(url || '').trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed
  return `https://${trimmed}`
}

const PRIORITIES = new Set(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])

function normalizePriority(value) {
  const p = String(value || 'MEDIUM').toUpperCase()
  return PRIORITIES.has(p) ? p : 'MEDIUM'
}

const POLARITIES = new Set(['POSITIVE', 'NEGATIVE'])

function normalizePolarity(value) {
  const p = String(value || 'POSITIVE').toUpperCase()
  return POLARITIES.has(p) ? p : 'POSITIVE'
}

const NAME_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 20000

function httpError(status, message) {
  return Object.assign(new Error(message), { status })
}

/**
 * Validate text fields shared by create/update (security: reject wrong types and oversized input).
 */
function assertScenarioTextFields({ name, description, url }) {
  if (name !== undefined && typeof name !== 'string') {
    throw httpError(400, 'Name must be a string')
  }
  if (typeof name === 'string' && name.trim().length > NAME_MAX_LENGTH) {
    throw httpError(400, `Name must be at most ${NAME_MAX_LENGTH} characters`)
  }
  if (description !== undefined && description !== null && typeof description !== 'string') {
    throw httpError(400, 'Description must be a string')
  }
  if (typeof description === 'string' && description.length > DESCRIPTION_MAX_LENGTH) {
    throw httpError(400, `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters`)
  }
  if (url !== undefined && url !== null && typeof url !== 'string') {
    throw httpError(400, 'URL must be a string')
  }
  // PostgreSQL text columns cannot store NUL bytes -> reject early with 400 instead of a 500.
  for (const [field, value] of Object.entries({ name, description, url })) {
    if (typeof value === 'string' && value.includes('\u0000')) {
      throw httpError(400, `${field} contains invalid characters`)
    }
  }
}

export async function createScenario(userId, data) {
  const {
    name,
    description,
    url,
    folderId = null,
    tags,
    precondition,
    expectedResult,
    priority,
    caseType,
    polarity,
    ownerId,
  } = data

  assertScenarioTextFields({ name, description, url })

  if (!name?.trim()) {
    throw httpError(400, 'Name is required')
  }

  const normalizedUrl = normalizeScenarioUrl(url)

  if (folderId) {
    await assertFolderBelongsToUser(folderId, userId)
  }

  const resolvedOwnerId = ownerId || userId
  if (resolvedOwnerId !== userId) {
    const owner = await prisma.user.findUnique({
      where: { id: resolvedOwnerId },
      select: { id: true },
    })
    if (!owner) throw httpError(404, 'Owner (PIC) not found')
  }

  try {
    const siblingCount = await prisma.scenario.count({
      where: { userId, folderId: folderId || null },
    })
    const scenarioCode = await allocateScenarioCode(prisma, {
      folderId: folderId || null,
      userId,
    })

    const scenario = await prisma.scenario.create({
      data: {
        name: name.trim(),
        description: sanitizeRichText(description || '') || '',
        url: normalizedUrl,
        userId,
        ownerId: resolvedOwnerId,
        precondition: precondition != null ? sanitizeRichText(String(precondition)) : null,
        expectedResult: expectedResult != null ? sanitizeRichText(String(expectedResult)) : null,
        priority: normalizePriority(priority),
        caseType: caseType != null ? String(caseType).trim() || 'Functional' : 'Functional',
        polarity: normalizePolarity(polarity),
        steps: 0,
        folderId: folderId || null,
        sortOrder: siblingCount,
        scenarioCode,
        ...(tags !== undefined ? { tags: normalizeTags(tags) } : {}),
      }
    })

    return scenario
  } catch (error) {
    if (error.status) throw error
    throw httpError(500, `Failed to create scenario: ${error.message}`)
  }
}

/**
 * Get all scenarios for a user
 */
export async function getUserScenarios(userId, options = {}) {
  const {
    skip = 0,
    take = 20,
    orderBy = 'createdAt',
    orderDirection = 'desc',
    favoritesOnly = false,
    tag = null,
    folderId = undefined,
    unfiled = false,
    includeDescendants = false,
  } = options

  try {
    const where = { userId }
    if (favoritesOnly) where.isFavorite = true
    if (tag) where.tags = { has: tag }

    if (unfiled) {
      where.folderId = null
    } else if (folderId) {
      if (includeDescendants) {
        const descendantIds = await collectDescendantIds(folderId, userId)
        where.folderId = { in: [folderId, ...descendantIds] }
      } else {
        where.folderId = folderId
      }
    }

    const orderClause =
      folderId || unfiled
        ? [{ sortOrder: 'asc' }, { name: 'asc' }]
        : [
            { isFavorite: 'desc' },
            { [orderBy]: orderDirection },
          ]

    const scenarios = await prisma.scenario.findMany({
      where,
      skip,
      take,
      orderBy: orderClause,
      select: {
        id: true,
        scenarioCode: true,
        name: true,
        description: true,
        precondition: true,
        expectedResult: true,
        priority: true,
        caseType: true,
        polarity: true,
        url: true,
        steps: true,
        isFavorite: true,
        tags: true,
        folderId: true,
        sortOrder: true,
        ownerId: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
        folder: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { testSteps: true } },
        executions: {
          orderBy: { startTime: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            testType: true,
            totalSteps: true,
            passedSteps: true,
            failedSteps: true,
            startTime: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    })

    const total = await prisma.scenario.count({ where })

    return {
      scenarios: scenarios.map((s) => {
        const mapped = withLiveStepCount(s)
        const last = s.executions?.[0] || null
        const { executions, ...rest } = mapped
        return { ...rest, lastResult: last }
      }),
      total,
    }
  } catch (error) {
    throw new Error(`Failed to fetch scenarios: ${error.message}`)
  }
}

/**
 * Get a single scenario by ID.
 * Owners always; ADMIN/LEAD/VIEWER may read any case (team view, e.g. from Test Runs).
 */
export async function getScenarioById(scenarioId, userId, { role } = {}) {
  try {
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      include: {
        testSteps: {
          orderBy: { stepNumber: 'asc' }
        },
        folder: { select: { id: true, name: true, parentId: true } },
        owner: { select: { id: true, name: true, email: true } },
        attachments: {
          where: { testStepId: null },
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            filename: true,
            originalName: true,
            mimeType: true,
            size: true,
            url: true,
            kind: true,
            createdAt: true,
            testStepId: true,
          },
        },
      }
    })

    if (!scenario) {
      throw Object.assign(new Error('Scenario not found'), { status: 404 })
    }

    if (scenario.userId !== userId && !canReadTeamQa(role)) {
      throw Object.assign(new Error('Unauthorized access to this scenario'), { status: 403 })
    }

    return scenario
  } catch (error) {
    if (error.status) throw error
    throw Object.assign(new Error(`Failed to fetch scenario: ${error.message}`), {
      status: 500,
    })
  }
}

/**
 * Runs history for a single test case (Testiny Runs tab).
 */
export async function getScenarioRuns(scenarioId, userId, { limit = 20, offset = 0, role } = {}) {
  await getScenarioById(scenarioId, userId, { role })

  const where = { userId, scenarioId }
  const take = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100)
  const skip = Math.max(parseInt(offset, 10) || 0, 0)
  const [executions, total] = await Promise.all([
    prisma.execution.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take,
      skip,
      select: {
        id: true,
        status: true,
        testType: true,
        browser: true,
        totalSteps: true,
        passedSteps: true,
        failedSteps: true,
        duration: true,
        startTime: true,
        endTime: true,
        createdAt: true,
        errorMessage: true,
        _count: { select: { stepResults: true } },
      },
    }),
    prisma.execution.count({ where }),
  ])

  const runs = executions.map((ex) => {
    const totalSteps = ex.totalSteps || 0
    const recorded = ex._count?.stepResults || 0
    const finishedDone = (ex.passedSteps || 0) + (ex.failedSteps || 0)
    const done = ex.status === 'RUNNING' ? recorded : finishedDone || recorded
    let percentComplete = 0
    if (totalSteps > 0) {
      percentComplete = Math.min(100, Math.round((done / totalSteps) * 100))
    } else if (ex.status === 'PASSED') {
      percentComplete = 100
    }
    const { _count, ...rest } = ex
    return { ...rest, recordedSteps: recorded, percentComplete }
  })

  return {
    runs,
    total,
    limit: take,
    offset: skip,
  }
}

/**
 * Update a scenario
 */
export async function updateScenario(scenarioId, userId, data) {
  const {
    name,
    description,
    url,
    tags,
    folderId,
    sortOrder,
    precondition,
    expectedResult,
    priority,
    caseType,
    polarity,
    ownerId,
  } = data

  assertScenarioTextFields({ name, description, url })

  try {
    // Verify ownership first
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId }
    })

    if (!scenario) {
      throw httpError(404, 'Scenario not found')
    }

    if (scenario.userId !== userId) {
      throw httpError(403, 'Unauthorized: Cannot update this scenario')
    }

    if (folderId !== undefined && folderId !== null) {
      await assertFolderBelongsToUser(folderId, userId)
    }

    if (ownerId !== undefined && ownerId !== null) {
      const owner = await prisma.user.findUnique({
        where: { id: ownerId },
        select: { id: true },
      })
      if (!owner) throw httpError(404, 'Owner (PIC) not found')
    }

    const nextData = {
      ...(name && { name }),
      ...(description !== undefined && { description: sanitizeRichText(description) }),
      ...(url !== undefined && { url: normalizeScenarioUrl(url) }),
      ...(tags !== undefined && { tags: normalizeTags(tags) }),
      ...(folderId !== undefined && { folderId: folderId || null }),
      ...(sortOrder !== undefined && { sortOrder: Number(sortOrder) || 0 }),
      ...(precondition !== undefined && {
        precondition: precondition == null ? null : sanitizeRichText(String(precondition)),
      }),
      ...(expectedResult !== undefined && {
        expectedResult: expectedResult == null ? null : sanitizeRichText(String(expectedResult)),
      }),
      ...(priority !== undefined && { priority: normalizePriority(priority) }),
      ...(caseType !== undefined && {
        caseType: caseType == null ? null : String(caseType).trim() || 'Functional',
      }),
      ...(polarity !== undefined && { polarity: normalizePolarity(polarity) }),
      ...(ownerId !== undefined && { ownerId: ownerId || null }),
    }

    const auditFields = [
      'name',
      'description',
      'url',
      'precondition',
      'expectedResult',
      'priority',
      'caseType',
      'polarity',
      'ownerId',
      'folderId',
    ]
    const auditEntries = []
    for (const field of auditFields) {
      if (!(field in nextData)) continue
      const oldVal = scenario[field] ?? null
      const newVal = nextData[field] ?? null
      if (String(oldVal ?? '') === String(newVal ?? '')) continue
      auditEntries.push({
        action: 'update',
        field,
        oldValue: oldVal,
        newValue: newVal,
      })
    }

    const updated = await prisma.scenario.update({
      where: { id: scenarioId },
      data: nextData,
      include: {
        owner: { select: { id: true, name: true, email: true } },
      },
    })

    if (auditEntries.length) {
      try {
        const { writeScenarioAudit } = await import('./scenarioAuditService.js')
        await writeScenarioAudit(scenarioId, userId, auditEntries)
      } catch (auditErr) {
        console.warn('Scenario audit log skipped:', auditErr.message)
      }
    }

    return updated
  } catch (error) {
    if (error.status) throw error
    throw httpError(500, `Failed to update scenario: ${error.message}`)
  }
}

/**
 * Move one or more scenarios into a folder (or unfiled)
 */
export async function moveScenarios(userId, { ids = [], folderId = null, sortOrders = null }) {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error('ids array is required')
  }

  if (folderId) {
    await assertFolderBelongsToUser(folderId, userId)
  }

  const owned = await prisma.scenario.findMany({
    where: { userId, id: { in: ids } },
    select: { id: true },
  })
  if (owned.length !== ids.length) {
    throw new Error('One or more scenarios were not found or unauthorized')
  }

  const orderMap = new Map()
  if (Array.isArray(sortOrders)) {
    for (const row of sortOrders) {
      if (row?.id != null) orderMap.set(row.id, Number(row.sortOrder) || 0)
    }
  }

  await prisma.$transaction(
    ids.map((id, index) =>
      prisma.scenario.update({
        where: { id },
        data: {
          folderId: folderId || null,
          sortOrder: orderMap.has(id) ? orderMap.get(id) : index,
        },
      })
    )
  )

  return { moved: ids.length, folderId: folderId || null }
}

function normalizeTags(tags) {
  if (!Array.isArray(tags)) return []
  return [...new Set(tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))].slice(0, 20)
}

export async function toggleScenarioFavorite(scenarioId, userId) {
  const scenario = await prisma.scenario.findUnique({ where: { id: scenarioId } })
  if (!scenario) throw httpError(404, 'Scenario not found')
  if (scenario.userId !== userId) throw httpError(403, 'Unauthorized: Cannot update this scenario')

  return prisma.scenario.update({
    where: { id: scenarioId },
    data: { isFavorite: !scenario.isFavorite },
  })
}

export async function updateScenarioTags(scenarioId, userId, tags) {
  const scenario = await prisma.scenario.findUnique({ where: { id: scenarioId } })
  if (!scenario) throw httpError(404, 'Scenario not found')
  if (scenario.userId !== userId) throw httpError(403, 'Unauthorized: Cannot update this scenario')

  return prisma.scenario.update({
    where: { id: scenarioId },
    data: { tags: normalizeTags(tags) },
  })
}

export async function listScenarioTags(userId) {
  const rows = await prisma.scenario.findMany({
    where: { userId },
    select: { tags: true },
  })
  const tagSet = new Set()
  for (const row of rows) {
    for (const tag of row.tags || []) tagSet.add(tag)
  }
  return [...tagSet].sort()
}

/**
 * Delete a scenario
 */
export async function deleteScenario(scenarioId, userId) {
  try {
    // Verify ownership
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId }
    })

    if (!scenario) {
      throw httpError(404, 'Scenario not found')
    }

    if (scenario.userId !== userId) {
      throw httpError(403, 'Unauthorized: Cannot delete this scenario')
    }

    // Delete all related test steps first
    await prisma.testStep.deleteMany({
      where: { scenarioId }
    })

    // Delete the scenario
    await prisma.scenario.delete({
      where: { id: scenarioId }
    })

    return { message: 'Scenario deleted successfully' }
  } catch (error) {
    if (error.status) throw error
    throw httpError(500, `Failed to delete scenario: ${error.message}`)
  }
}

/**
 * Duplicate a scenario
 */
export async function duplicateScenario(scenarioId, userId) {
  try {
    // Get original scenario with all steps
    const original = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      include: {
        testSteps: true
      }
    })

    if (!original) {
      throw new Error('Scenario not found')
    }

    if (original.userId !== userId) {
      throw new Error('Unauthorized: Cannot duplicate this scenario')
    }

    const copyName = `${original.name} (Copy)`
    const scenarioCode = await allocateScenarioCode(prisma, {
      folderId: original.folderId || null,
      userId,
    })

    // Create new scenario (same folder as original)
    const newScenario = await prisma.scenario.create({
      data: {
        name: copyName,
        description: original.description,
        url: original.url,
        userId,
        steps: original.steps,
        tags: original.tags || [],
        isFavorite: false,
        folderId: original.folderId || null,
        sortOrder: original.sortOrder ?? 0,
        scenarioCode,
        precondition: original.precondition,
        expectedResult: original.expectedResult,
        priority: original.priority ?? 'MEDIUM',
        caseType: original.caseType ?? 'Functional',
        polarity: original.polarity ?? 'POSITIVE',
        ownerId: original.ownerId,
      }
    })

    // Duplicate all test steps
    if (original.testSteps.length > 0) {
      await prisma.testStep.createMany({
        data: original.testSteps.map((step) => ({
          scenarioId: newScenario.id,
          stepNumber: step.stepNumber,
          type: step.type,
          description: step.description,
          selector: step.selector,
          value: step.value,
          metadata: step.metadata
        }))
      })
    }

    return newScenario
  } catch (error) {
    throw new Error(`Failed to duplicate scenario: ${error.message}`)
  }
}

/**
 * Get scenario statistics
 */
export async function getScenarioStats(scenarioId, userId) {
  try {
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      include: {
        testSteps: true,
        executions: {
          include: {
            _count: true
          }
        }
      }
    })

    if (!scenario) {
      throw new Error('Scenario not found')
    }

    if (scenario.userId !== userId) {
      throw new Error('Unauthorized')
    }

    const totalExecutions = scenario.executions.length
    const passedExecutions = scenario.executions.filter(
      (e) => e.status === 'PASSED'
    ).length

    return {
      scenarioId: scenario.id,
      name: scenario.name,
      scenarioCode: scenario.scenarioCode || null,
      totalSteps: scenario.testSteps.length,
      totalExecutions,
      passedExecutions,
      successRate: totalExecutions > 0 ? (passedExecutions / totalExecutions) * 100 : 0
    }
  } catch (error) {
    throw new Error(`Failed to fetch scenario stats: ${error.message}`)
  }
}

async function ensureScenarioCode(scenario) {
  if (scenario.scenarioCode) return scenario.scenarioCode
  const scenarioCode = await allocateScenarioCode(prisma, {
    folderId: scenario.folderId || null,
    userId: scenario.userId,
  })
  await prisma.scenario.update({
    where: { id: scenario.id },
    data: { scenarioCode },
  })
  return scenarioCode
}

/**
 * Reminders for unfinished / never-run / stuck scenarios.
 */
export async function getScenarioReminders(userId, { limit = 8 } = {}) {
  const stuckBefore = new Date(Date.now() - STUCK_EXECUTION_MINUTES * 60 * 1000)

  const scenarios = await prisma.scenario.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    take: 100,
    select: {
      id: true,
      scenarioCode: true,
      name: true,
      steps: true,
      folderId: true,
      userId: true,
      updatedAt: true,
      _count: { select: { testSteps: true } },
      executions: {
        orderBy: [{ startTime: 'desc' }, { createdAt: 'desc' }],
        take: 1,
        select: {
          id: true,
          status: true,
          startTime: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  })

  const stuck = []
  const draft = []
  const neverRun = []

  for (const s of scenarios) {
    const stepCount = s._count?.testSteps ?? s.steps ?? 0
    const last = s.executions?.[0] || null
    const scenarioCode = await ensureScenarioCode(s)
    const base = {
      id: s.id,
      name: s.name,
      scenarioCode,
      steps: stepCount,
      updatedAt: s.updatedAt,
    }

    if (stepCount === 0) {
      draft.push({
        ...base,
        type: 'draft',
        executionId: null,
        executionStatus: null,
      })
      continue
    }

    if (!last) {
      neverRun.push({
        ...base,
        type: 'never_run',
        executionId: null,
        executionStatus: null,
      })
      continue
    }

    const stuckStatuses = ['PENDING', 'RUNNING']
    const refTime = last.updatedAt || last.startTime || last.createdAt
    if (
      stuckStatuses.includes(last.status) &&
      refTime &&
      new Date(refTime) < stuckBefore
    ) {
      stuck.push({
        ...base,
        type: 'stuck',
        executionId: last.id,
        executionStatus: last.status,
        stuckSince: refTime,
      })
    }
  }

  const items = [
    ...stuck.slice(0, limit),
    ...draft.slice(0, Math.max(0, limit - stuck.length)),
    ...neverRun.slice(0, Math.max(0, limit - stuck.length - draft.length)),
  ].slice(0, limit)

  return {
    items,
    counts: {
      stuck: stuck.length,
      draft: draft.length,
      neverRun: neverRun.length,
      total: stuck.length + draft.length + neverRun.length,
    },
    stuckAfterMinutes: STUCK_EXECUTION_MINUTES,
  }
}
