import { prisma } from '../lib/prisma.js'
import { assertCanMutateBugs, QA_WRITER_ROLES } from '../constants/roles.js'

const ISSUE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']
/**
 * Bugs still in the QA/dev loop (not yet closed). Auto-bug dedup uses this so a bug that a
 * developer marked Resolved never gets duplicated before QA verifies and closes it.
 */
export const ACTIVE_ISSUE_STATUSES = ['OPEN', 'IN_PROGRESS', 'RESOLVED']
const ISSUE_SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const MAX_TAGS = 5
const TAG_MAX_LENGTH = 30
const TITLE_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 5000
/** Midpoint positions closer than this trigger a column rebalance. */
const MIN_POSITION_GAP = 1e-6

function normalizeStatus(value) {
  const status = String(value || '').toUpperCase()
  return ISSUE_STATUSES.includes(status) ? status : null
}

/** Bug title: trimmed, required and length-capped (inline edit + create share this). */
function normalizeTitle(value) {
  const title = String(value ?? '').trim().replace(/\s+/g, ' ')
  if (!title) throw Object.assign(new Error('Title is required'), { status: 400 })
  if (title.length > TITLE_MAX_LENGTH) {
    throw Object.assign(new Error(`Title must be ${TITLE_MAX_LENGTH} characters or less`), {
      status: 400,
    })
  }
  return title
}

/** Bug description: trimmed, length-capped, blank becomes null. */
function normalizeDescription(value) {
  if (value === null || value === undefined) return null
  const description = String(value).trim()
  if (!description) return null
  if (description.length > DESCRIPTION_MAX_LENGTH) {
    throw Object.assign(
      new Error(`Description must be ${DESCRIPTION_MAX_LENGTH} characters or less`),
      { status: 400 }
    )
  }
  return description
}

/** Developer resolution metadata only makes sense while the bug is Resolved. */
function clearsResolution(status) {
  return status === 'OPEN' || status === 'IN_PROGRESS'
}

function normalizeSeverity(value) {
  const severity = String(value || '').toUpperCase()
  return ISSUE_SEVERITIES.includes(severity) ? severity : null
}

/** Trim, drop blanks/dupes (case-insensitive), cap length + count (Jira-style labels). */
function normalizeTags(tags) {
  const raw = Array.isArray(tags) ? tags : String(tags ?? '').split(',')
  const seen = new Set()
  const out = []
  for (const item of raw) {
    const tag = String(item ?? '').trim().slice(0, TAG_MAX_LENGTH)
    const key = tag.toLowerCase()
    if (tag && !seen.has(key)) {
      seen.add(key)
      out.push(tag)
    }
    if (out.length >= MAX_TAGS) break
  }
  return out
}

async function assertUserCanMutateBugs(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })
  assertCanMutateBugs(user?.role)
}

async function assertAssignableUser(assigneeId) {
  const assignee = await prisma.user.findUnique({
    where: { id: assigneeId },
    select: { id: true, isActive: true, role: true },
  })
  if (!assignee || !assignee.isActive || !QA_WRITER_ROLES.includes(assignee.role)) {
    throw Object.assign(new Error('Assignee must be an active QA user'), { status: 400 })
  }
  return assignee
}

/** Board rank: lower position = higher on the board, new cards go on top. */
export async function nextTopPosition(status) {
  const row = await prisma.issue.aggregate({
    where: { status },
    _min: { position: true },
  })
  const min = row?._min?.position
  return typeof min === 'number' ? min - 1 : 0
}

/** Position between two neighbours (before = card above, after = card below). */
function computePositionBetween(before, after) {
  const beforePos = before?.position
  const afterPos = after?.position
  if (typeof beforePos === 'number' && typeof afterPos === 'number') {
    return (beforePos + afterPos) / 2
  }
  if (typeof beforePos === 'number') return beforePos + 1
  if (typeof afterPos === 'number') return afterPos - 1
  return 0
}

function issueInclude() {
  return {
    execution: {
      select: {
        id: true,
        status: true,
        createdAt: true,
        scenario: { select: { id: true, name: true } },
      },
    },
    scenario: { select: { id: true, name: true, url: true } },
    assignee: { select: { id: true, name: true, email: true } },
    attachments: {
      orderBy: { createdAt: 'asc' },
      select: {
        id: true,
        filename: true,
        originalName: true,
        mimeType: true,
        size: true,
        url: true,
        createdAt: true,
      },
    },
  }
}

/** Bugs a user may see: created by them, or linked to their executions / cases. */
/**
 * Bugs a user may see: own bugs, bugs from own executions and bugs linked to own cases.
 * Exported so the global search uses the exact same scope as the Bugs list.
 */
export function ownedScopeWhere(userId) {
  return {
    OR: [
      { userId },
      { execution: { userId } },
      { scenario: { userId } },
    ],
  }
}

/**
 * `active` (default) hides archived bugs, `archived` shows only the archive,
 * `all` shows both. Booleans are accepted for convenience (`archived=true`).
 */
function normalizeArchivedFilter(value) {
  if (value === true) return 'archived'
  if (value === false || value == null || value === '') return 'active'
  const raw = String(value).toLowerCase()
  if (raw === 'true' || raw === '1' || raw === 'archived') return 'archived'
  if (raw === 'all') return 'all'
  return 'active'
}

export async function listIssues(
  userId,
  { status, source, severity, assigneeId, q, tag, sort, archived, limit = 50, offset = 0 } = {}
) {
  const scopeWhere = ownedScopeWhere(userId)
  const normalizedStatus = normalizeStatus(status)
  const normalizedSeverity = normalizeSeverity(severity)
  const search = typeof q === 'string' ? q.trim() : ''
  const label = typeof tag === 'string' ? tag.trim() : ''
  const archivedFilter = normalizeArchivedFilter(archived)

  // Filters shared by the result list and the per-column counters (no status filter).
  const commonFilters = [
    ...(source ? [{ source }] : []),
    ...(normalizedSeverity ? [{ severity: normalizedSeverity }] : []),
    ...(assigneeId ? [{ assigneeId }] : []),
    ...(label ? [{ tags: { has: label } }] : []),
    ...(search
      ? [
          {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          },
        ]
      : []),
  ]
  const archivedFilters =
    archivedFilter === 'all'
      ? []
      : [archivedFilter === 'archived' ? { archivedAt: { not: null } } : { archivedAt: null }]

  const where = {
    AND: [
      scopeWhere,
      ...(normalizedStatus ? [{ status: normalizedStatus }] : []),
      ...commonFilters,
      ...archivedFilters,
    ],
  }
  const countsWhere = { AND: [scopeWhere, ...commonFilters, ...archivedFilters] }
  // Archive badge counter ignores the archived filter so the UI can always show "Arsip (N)".
  const archivedCountWhere = { AND: [scopeWhere, ...commonFilters, { archivedAt: { not: null } }] }

  const orderBy = sort === 'board'
    ? [{ position: 'asc' }, { createdAt: 'desc' }]
    : { createdAt: 'desc' }

  const [issues, total, grouped, archivedCount] = await Promise.all([
    prisma.issue.findMany({
      where,
      include: issueInclude(),
      orderBy,
      take: limit,
      skip: offset,
    }),
    prisma.issue.count({ where }),
    prisma.issue.groupBy({
      by: ['status'],
      where: countsWhere,
      _count: { _all: true },
    }),
    prisma.issue.count({ where: archivedCountWhere }),
  ])

  const counts = Object.fromEntries(ISSUE_STATUSES.map((s) => [s, 0]))
  for (const row of grouped || []) {
    if (row?.status && row.status in counts) counts[row.status] = row._count?._all ?? 0
  }

  return { issues, total, limit, offset, counts, archivedCount }
}

export async function getIssueById(userId, issueId) {
  const issue = await prisma.issue.findUnique({
    where: { id: issueId },
    include: {
      execution: {
        select: {
          id: true,
          status: true,
          errorMessage: true,
          failedSteps: true,
          userId: true,
          scenario: { select: { id: true, name: true, url: true } },
          stepResults: {
            where: { status: 'FAILED' },
            include: { testStep: { select: { stepNumber: true, description: true, type: true } } },
          },
        },
      },
      scenario: { select: { id: true, name: true, url: true, userId: true } },
      user: { select: { id: true, name: true, email: true } },
      assignee: { select: { id: true, name: true, email: true } },
      attachments: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          filename: true,
          originalName: true,
          mimeType: true,
          size: true,
          url: true,
          createdAt: true,
        },
      },
    },
  })
  const owned =
    issue &&
    (issue.userId === userId ||
      issue.execution?.userId === userId ||
      issue.scenario?.userId === userId)
  if (!owned) {
    throw Object.assign(new Error('Issue not found'), { status: 404 })
  }
  return issue
}

export async function updateIssue(userId, issueId, data = {}) {
  await assertUserCanMutateBugs(userId)
  const existing = await getIssueById(userId, issueId)

  const payload = {}
  if (data.status !== undefined) {
    const status = normalizeStatus(data.status)
    if (!status) throw Object.assign(new Error('Invalid issue status'), { status: 400 })
    payload.status = status
  }
  if (data.severity !== undefined) {
    const severity = normalizeSeverity(data.severity)
    if (!severity) throw Object.assign(new Error('Invalid issue severity'), { status: 400 })
    payload.severity = severity
  }
  if (data.title !== undefined) payload.title = normalizeTitle(data.title)
  if (data.description !== undefined) payload.description = normalizeDescription(data.description)
  if (data.position !== undefined) {
    const position = Number(data.position)
    if (Number.isNaN(position)) throw Object.assign(new Error('Invalid position'), { status: 400 })
    payload.position = position
  }
  if (data.assigneeId !== undefined) {
    if (data.assigneeId === null || data.assigneeId === '') {
      payload.assigneeId = null
    } else {
      const assignee = await assertAssignableUser(data.assigneeId)
      payload.assigneeId = assignee.id
    }
  }
  if (data.tags !== undefined) payload.tags = normalizeTags(data.tags)
  if (data.archived !== undefined) {
    if (data.archived === true) {
      const resolvedStatus = payload.status ?? existing.status
      if (resolvedStatus !== 'CLOSED') {
        throw Object.assign(new Error('Only closed bugs can be archived'), { status: 400 })
      }
      payload.archivedAt = existing.archivedAt ?? new Date()
    } else if (data.archived === false) {
      payload.archivedAt = null
    } else {
      throw Object.assign(new Error('Invalid archived flag'), { status: 400 })
    }
  }
  // Reopening an archived bug puts it back on the active board automatically.
  if (
    payload.status &&
    payload.status !== 'CLOSED' &&
    payload.archivedAt === undefined &&
    existing.archivedAt
  ) {
    payload.archivedAt = null
  }
  // Reopening a Resolved bug (Open / In Progress) drops the developer's fix report.
  if (
    payload.status &&
    clearsResolution(payload.status) &&
    (existing.resolvedAt || existing.resolvedByName)
  ) {
    payload.resolvedByName = null
    payload.resolvedNote = null
    payload.resolvedAt = null
  }

  const updated = await prisma.issue.update({
    where: { id: issueId },
    data: payload,
    include: issueInclude(),
  })
  // Closing a bug auto-moves any linked project task to Done (board stays in sync).
  if (updated.status === 'CLOSED' && existing.status !== 'CLOSED') {
    await syncLinkedTasksToDone(issueId)
  }
  return updated
}

/**
 * Manual bug report by QA (optional scenario / execution link).
 */
export async function createManualIssue(userId, payload = {}) {
  await assertUserCanMutateBugs(userId)
  const title = normalizeTitle(payload.title)
  const description = normalizeDescription(payload.description)

  let scenarioId = payload.scenarioId || null
  let executionId = payload.executionId || null

  if (executionId) {
    const execution = await prisma.execution.findFirst({
      where: { id: executionId, userId },
      select: { id: true, scenarioId: true },
    })
    if (!execution) {
      throw Object.assign(new Error('Execution not found'), { status: 404 })
    }
    executionId = execution.id
    scenarioId = scenarioId || execution.scenarioId
  }

  if (scenarioId) {
    const scenario = await prisma.scenario.findFirst({
      where: { id: scenarioId, userId },
      select: { id: true },
    })
    if (!scenario) {
      throw Object.assign(new Error('Scenario not found'), { status: 404 })
    }
  }

  const severity = normalizeSeverity(payload.severity) || 'MEDIUM'
  const status = normalizeStatus(payload.status) || 'OPEN'

  let assigneeId = null
  if (payload.assigneeId) {
    const assignee = await assertAssignableUser(payload.assigneeId)
    assigneeId = assignee.id
  }

  const stepNumber =
    payload.stepNumber != null && !Number.isNaN(Number(payload.stepNumber))
      ? Number(payload.stepNumber)
      : null

  const position = await nextTopPosition(status)

  return prisma.issue.create({
    data: {
      title,
      description,
      status,
      severity,
      position,
      stepNumber,
      tags: normalizeTags(payload.tags),
      source: payload.source === 'AUTO' ? 'AUTO' : 'MANUAL',
      userId,
      scenarioId,
      executionId,
      assigneeId,
    },
    include: issueInclude(),
  })
}

export async function createIssueFromExecution(executionId) {
  const execution = await prisma.execution.findUnique({
    where: { id: executionId },
    include: {
      scenario: { select: { name: true, id: true } },
      stepResults: {
        where: { status: 'FAILED' },
        include: { testStep: { select: { stepNumber: true } } },
        take: 1,
      },
    },
  })
  if (!execution || execution.status !== 'FAILED') return null

  try {
    await assertUserCanMutateBugs(execution.userId)
  } catch {
    // VIEWER (or unknown) runs stay read-only — no auto bug
    return null
  }

  const existing = await prisma.issue.findFirst({
    where: { executionId, status: { in: ACTIVE_ISSUE_STATUSES } },
  })
  if (existing) return existing

  const failedStep = execution.stepResults[0]?.testStep?.stepNumber
  const title = `Test failed: ${execution.scenario.name}`
  const description = [
    execution.errorMessage,
    failedStep ? `Failed at step ${failedStep}` : null,
  ]
    .filter(Boolean)
    .join('\n')

  return prisma.issue.create({
    data: {
      title,
      description: description || 'Execution failed',
      status: 'OPEN',
      severity: 'HIGH',
      position: await nextTopPosition('OPEN'),
      stepNumber: failedStep ?? null,
      source: 'AUTO',
      executionId,
      scenarioId: execution.scenarioId,
      userId: execution.userId,
    },
  })
}

/** Evenly re-space a column so midpoint math keeps working after heavy reordering. */
async function rebalanceColumn(status) {
  const items = await prisma.issue.findMany({
    where: { status },
    select: { id: true, position: true },
    orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
  })
  for (let index = 0; index < items.length; index += 1) {
    await prisma.issue.update({ where: { id: items[index].id }, data: { position: index } })
  }
}

/**
 * Move a bug between/inside board columns (drag & drop).
 * `beforeId` = card directly above the drop slot, `afterId` = card directly below it.
 */
export async function moveIssue(userId, issueId, { status, beforeId, afterId } = {}) {
  await assertUserCanMutateBugs(userId)
  const issue = await getIssueById(userId, issueId)

  const targetStatus = normalizeStatus(status ?? issue.status)
  if (!targetStatus) throw Object.assign(new Error('Invalid issue status'), { status: 400 })

  const neighborIds = [beforeId, afterId].filter((id) => id && id !== issueId)
  const neighbors = neighborIds.length
    ? await prisma.issue.findMany({
        where: { id: { in: neighborIds }, status: targetStatus },
        select: { id: true, position: true },
      })
    : []
  const byId = new Map((neighbors || []).map((n) => [n.id, n]))
  let before = byId.get(beforeId) || null
  let after = byId.get(afterId) || null

  // Both anchors vanished (e.g. stale board) → append to the end of the column.
  if (beforeId && afterId && !before && !after) {
    before = null
    after = null
  }

  let position = computePositionBetween(before, after)

  if (
    before &&
    after &&
    Math.abs(before.position - after.position) < MIN_POSITION_GAP
  ) {
    await rebalanceColumn(targetStatus)
    const refreshed = await prisma.issue.findMany({
      where: { id: { in: [before.id, after.id] } },
      select: { id: true, position: true },
    })
    const refreshedById = new Map((refreshed || []).map((n) => [n.id, n]))
    position = computePositionBetween(refreshedById.get(before.id), refreshedById.get(after.id))
  }

  const updateData = { status: targetStatus, position }
  // Dragging an archived bug out of Closed puts it back on the active board.
  if (targetStatus !== 'CLOSED' && issue.archivedAt) updateData.archivedAt = null
  // Dragging a Resolved bug back to Open / In Progress reopens it → clear the dev fix report.
  if (clearsResolution(targetStatus) && (issue.resolvedAt || issue.resolvedByName)) {
    updateData.resolvedByName = null
    updateData.resolvedNote = null
    updateData.resolvedAt = null
  }

  const updated = await prisma.issue.update({
    where: { id: issueId },
    data: updateData,
    include: issueInclude(),
  })
  // Closing a bug auto-moves any linked project task to Done (board stays in sync).
  if (targetStatus === 'CLOSED' && issue.status !== 'CLOSED') {
    await syncLinkedTasksToDone(issueId)
  }
  return updated
}

/**
 * When a bug is closed, any project task linked to it (`task.issueId`) that isn't
 * DONE yet automatically moves to Done so the project board reflects the bug state.
 */
async function syncLinkedTasksToDone(issueId) {
  const result = await prisma.task.updateMany({
    where: { issueId, status: { not: 'DONE' } },
    data: { status: 'DONE' },
  })
  return result?.count ?? 0
}

/**
 * Bulk archive every CLOSED bug still sitting on the board (Jira-style "archive done").
 * Archived bugs stay readable via `listIssues({ archived: 'archived' | 'all' })`.
 */
export async function archiveClosedIssues(userId) {
  await assertUserCanMutateBugs(userId)
  const result = await prisma.issue.updateMany({
    where: { AND: [ownedScopeWhere(userId), { status: 'CLOSED', archivedAt: null }] },
    data: { archivedAt: new Date() },
  })
  return { archived: result?.count ?? 0 }
}

/** QA writers that can be picked as bug assignee (ADMIN / LEAD / USER, active only). */
export async function listAssignees() {
  return prisma.user.findMany({
    where: { isActive: true, role: { in: QA_WRITER_ROLES } },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: 'asc' },
  })
}
