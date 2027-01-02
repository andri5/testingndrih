import { prisma } from '../lib/prisma.js'
import { assertCanMutateQa, QA_WRITER_ROLES } from '../constants/roles.js'

export const TASK_STATUSES = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']
const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
const MAX_TAGS = 5
const TAG_MAX_LENGTH = 30
const TITLE_MAX_LENGTH = 200
const DESCRIPTION_MAX_LENGTH = 5000
/** Midpoint positions closer than this trigger a column rebalance. */
const MIN_POSITION_GAP = 1e-6

function normalizeStatus(value) {
  const status = String(value || '').toUpperCase()
  return TASK_STATUSES.includes(status) ? status : null
}

function normalizePriority(value) {
  const priority = String(value || '').toUpperCase()
  return TASK_PRIORITIES.includes(priority) ? priority : null
}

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

function normalizeDueDate(value) {
  if (value === null || value === undefined || value === '') return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw Object.assign(new Error('Invalid due date'), { status: 400 })
  }
  return date
}

/** Trim, drop blanks/dupes (case-insensitive), cap length + count. */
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

async function assertUserCanMutate(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })
  assertCanMutateQa(user?.role)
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

/** Fetch a project the user owns, or throw 404 (IDOR guard). */
async function assertProjectOwned(userId, projectId) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true, key: true, name: true },
  })
  if (!project) {
    throw Object.assign(new Error('Project not found'), { status: 404 })
  }
  return project
}

/** Ownership scope for a linked bug: own bug, own execution, or own case. */
function issueOwnedScope(userId) {
  return {
    OR: [{ userId }, { execution: { userId } }, { scenario: { userId } }],
  }
}

function subtaskSelect() {
  return {
    id: true,
    number: true,
    projectNumber: true,
    title: true,
    status: true,
    priority: true,
    position: true,
    createdAt: true,
    assignee: { select: { id: true, name: true, email: true } },
  }
}

function taskInclude() {
  return {
    project: { select: { id: true, key: true, name: true } },
    assignee: { select: { id: true, name: true, email: true } },
    scenario: { select: { id: true, name: true } },
    issue: {
      select: { id: true, number: true, title: true, status: true, severity: true },
    },
    parent: { select: { id: true, projectNumber: true, title: true, status: true } },
    /** Child cards — rendered as the progress list on the board card + detail drawer. */
    subtasks: {
      where: { archivedAt: null },
      select: subtaskSelect(),
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
    },
  }
}

/** Detail payload: also carries the task's own files plus documents of the linked case and bug. */
function taskDetailInclude() {
  return {
    ...taskInclude(),
    attachments: { orderBy: { createdAt: 'asc' } },
    scenario: {
      select: {
        id: true,
        name: true,
        attachments: {
          where: { testStepId: null },
          orderBy: { createdAt: 'asc' },
          select: { id: true, originalName: true, mimeType: true, size: true, url: true },
        },
      },
    },
    issue: {
      select: {
        id: true,
        number: true,
        title: true,
        status: true,
        severity: true,
        attachments: {
          orderBy: { createdAt: 'asc' },
          select: { id: true, originalName: true, mimeType: true, size: true, url: true },
        },
      },
    },
  }
}

/** Board rank: lower position = higher on the board, new cards go on top. */
export async function nextTopPosition(projectId, status) {
  const row = await prisma.task.aggregate({
    where: { projectId, status },
    _min: { position: true },
  })
  const min = row?._min?.position
  return typeof min === 'number' ? min - 1 : 0
}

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

/** Evenly re-space a column so midpoint math keeps working after heavy reordering. */
async function rebalanceColumn(projectId, status) {
  const items = await prisma.task.findMany({
    where: { projectId, status },
    select: { id: true, position: true },
    orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
  })
  for (let index = 0; index < items.length; index += 1) {
    await prisma.task.update({ where: { id: items[index].id }, data: { position: index } })
  }
}

/** A task is owned when its project belongs to the user. */
async function getOwnedTask(userId, taskId, include = taskInclude()) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, project: { userId } },
    include,
  })
  if (!task) {
    throw Object.assign(new Error('Task not found'), { status: 404 })
  }
  return task
}

function normalizeArchivedFilter(value) {
  if (value === true) return 'archived'
  if (value === false || value == null || value === '') return 'active'
  const raw = String(value).toLowerCase()
  if (raw === 'true' || raw === '1' || raw === 'archived') return 'archived'
  if (raw === 'all') return 'all'
  return 'active'
}

export async function listTasks(
  userId,
  projectId,
  { status, assigneeId, priority, q, tag, sort, archived, limit = 200, offset = 0 } = {}
) {
  const project = await assertProjectOwned(userId, projectId)
  const normalizedStatus = normalizeStatus(status)
  const normalizedPriority = normalizePriority(priority)
  const search = typeof q === 'string' ? q.trim() : ''
  const label = typeof tag === 'string' ? tag.trim() : ''
  const archivedFilter = normalizeArchivedFilter(archived)

  const commonFilters = [
    ...(normalizedPriority ? [{ priority: normalizedPriority }] : []),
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

  // Sub-tasks live on their parent card, so the board columns only show root tasks.
  const where = {
    AND: [
      { projectId, parentId: null },
      ...(normalizedStatus ? [{ status: normalizedStatus }] : []),
      ...commonFilters,
      ...archivedFilters,
    ],
  }
  const countsWhere = { AND: [{ projectId, parentId: null }, ...commonFilters, ...archivedFilters] }
  const archivedCountWhere = {
    AND: [{ projectId, parentId: null }, ...commonFilters, { archivedAt: { not: null } }],
  }

  const orderBy =
    sort === 'board' ? [{ position: 'asc' }, { createdAt: 'desc' }] : { createdAt: 'desc' }

  const [tasks, total, grouped, archivedCount] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude(),
      orderBy,
      take: limit,
      skip: offset,
    }),
    prisma.task.count({ where }),
    prisma.task.groupBy({
      by: ['status'],
      where: countsWhere,
      _count: { _all: true },
    }),
    prisma.task.count({ where: archivedCountWhere }),
  ])

  const counts = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]))
  for (const row of grouped || []) {
    if (row?.status && row.status in counts) counts[row.status] = row._count?._all ?? 0
  }

  return {
    project: { id: project.id, key: project.key, name: project.name },
    tasks,
    total,
    limit,
    offset,
    counts,
    archivedCount,
  }
}

export async function getTaskById(userId, taskId) {
  return getOwnedTask(userId, taskId, taskDetailInclude())
}

async function resolveScenarioLink(userId, scenarioId) {
  if (!scenarioId) return null
  const scenario = await prisma.scenario.findFirst({
    where: { id: scenarioId, userId },
    select: { id: true },
  })
  if (!scenario) {
    throw Object.assign(new Error('Scenario not found'), { status: 404 })
  }
  return scenario.id
}

async function resolveIssueLink(userId, issueId) {
  if (!issueId) return null
  const issue = await prisma.issue.findFirst({
    where: { id: issueId, ...issueOwnedScope(userId) },
    select: { id: true },
  })
  if (!issue) {
    throw Object.assign(new Error('Issue not found'), { status: 404 })
  }
  return issue.id
}

/** A sub-task parent must be a root card of the same project — nesting stops at one level. */
async function resolveParentTask(userId, projectId, parentId) {
  if (!parentId) return null
  const parent = await prisma.task.findFirst({
    where: { id: parentId, projectId, project: { userId } },
    select: { id: true, parentId: true, status: true, archivedAt: true },
  })
  if (!parent) {
    throw Object.assign(new Error('Parent task not found'), { status: 404 })
  }
  if (parent.parentId) {
    throw Object.assign(new Error('Sub-task cannot have its own sub-tasks'), { status: 400 })
  }
  if (parent.archivedAt) {
    throw Object.assign(new Error('Cannot add sub-tasks to an archived task'), { status: 400 })
  }
  return parent
}

/** Sub-tasks are appended to the end of their sibling list instead of on top. */
async function nextSubtaskPosition(parentId) {
  const row = await prisma.task.aggregate({
    where: { parentId },
    _max: { position: true },
  })
  const max = row?._max?.position
  return typeof max === 'number' ? max + 1 : 0
}

export async function createTask(userId, projectId, data = {}) {
  await assertUserCanMutate(userId)
  await assertProjectOwned(userId, projectId)

  const title = normalizeTitle(data.title)
  const description = normalizeDescription(data.description)
  const parent = await resolveParentTask(userId, projectId, data.parentId || null)
  // A sub-task inherits the parent's status unless the caller picks one.
  const status = normalizeStatus(data.status) || parent?.status || 'TODO'
  const priority = normalizePriority(data.priority) || 'MEDIUM'
  const dueDate = normalizeDueDate(data.dueDate)
  const scenarioId = await resolveScenarioLink(userId, data.scenarioId || null)
  const issueId = await resolveIssueLink(userId, data.issueId || null)

  let assigneeId = null
  if (data.assigneeId) {
    const assignee = await assertAssignableUser(data.assigneeId)
    assigneeId = assignee.id
  }

  const position = parent
    ? await nextSubtaskPosition(parent.id)
    : await nextTopPosition(projectId, status)

  // Per-project sequential key (APP-1, APP-2, ...) instead of the global `number` sequence.
  const counter = await prisma.project.update({
    where: { id: projectId },
    data: { taskCounter: { increment: 1 } },
    select: { taskCounter: true },
  })

  return prisma.task.create({
    data: {
      title,
      description,
      status,
      priority,
      position,
      tags: normalizeTags(data.tags),
      dueDate,
      projectNumber: counter.taskCounter,
      projectId,
      userId,
      scenarioId,
      issueId,
      assigneeId,
      parentId: parent?.id ?? null,
    },
    include: taskInclude(),
  })
}

export async function updateTask(userId, taskId, data = {}) {
  await assertUserCanMutate(userId)
  const existing = await getOwnedTask(userId, taskId)

  const payload = {}
  if (data.status !== undefined) {
    const status = normalizeStatus(data.status)
    if (!status) throw Object.assign(new Error('Invalid task status'), { status: 400 })
    payload.status = status
  }
  if (data.priority !== undefined) {
    const priority = normalizePriority(data.priority)
    if (!priority) throw Object.assign(new Error('Invalid task priority'), { status: 400 })
    payload.priority = priority
  }
  if (data.title !== undefined) payload.title = normalizeTitle(data.title)
  if (data.description !== undefined) payload.description = normalizeDescription(data.description)
  if (data.dueDate !== undefined) payload.dueDate = normalizeDueDate(data.dueDate)
  if (data.tags !== undefined) payload.tags = normalizeTags(data.tags)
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
  if (data.scenarioId !== undefined) {
    payload.scenarioId = await resolveScenarioLink(userId, data.scenarioId || null)
  }
  if (data.issueId !== undefined) {
    payload.issueId = await resolveIssueLink(userId, data.issueId || null)
  }
  if (data.parentId !== undefined) {
    if (!data.parentId) {
      payload.parentId = null
    } else {
      if (data.parentId === taskId) {
        throw Object.assign(new Error('A task cannot be its own parent'), { status: 400 })
      }
      const childCount = await prisma.task.count({ where: { parentId: taskId } })
      if (childCount > 0) {
        throw Object.assign(new Error('Task with sub-tasks cannot become a sub-task'), {
          status: 400,
        })
      }
      const parent = await resolveParentTask(userId, existing.projectId, data.parentId)
      payload.parentId = parent.id
    }
  }
  if (data.archived !== undefined) {
    if (data.archived === true) {
      const resolvedStatus = payload.status ?? existing.status
      if (resolvedStatus !== 'DONE') {
        throw Object.assign(new Error('Only done tasks can be archived'), { status: 400 })
      }
      payload.archivedAt = existing.archivedAt ?? new Date()
    } else if (data.archived === false) {
      payload.archivedAt = null
    } else {
      throw Object.assign(new Error('Invalid archived flag'), { status: 400 })
    }
  }
  // Reopening an archived task puts it back on the active board automatically.
  if (
    payload.status &&
    payload.status !== 'DONE' &&
    payload.archivedAt === undefined &&
    existing.archivedAt
  ) {
    payload.archivedAt = null
  }

  return prisma.task.update({
    where: { id: taskId },
    data: payload,
    include: taskDetailInclude(),
  })
}

export async function deleteTask(userId, taskId) {
  await assertUserCanMutate(userId)
  await getOwnedTask(userId, taskId)
  // Sub-tasks cascade away in the database, but their attachment folders on disk
  // have to be removed explicitly, so collect them before the delete runs.
  const subtasks = (await prisma.task.findMany({
    where: { parentId: taskId },
    select: { id: true },
  })) || []
  await prisma.task.delete({ where: { id: taskId } })
  return { deleted: true, deletedTaskIds: [taskId, ...subtasks.map((subtask) => subtask.id)] }
}

export async function moveTask(userId, taskId, { status, beforeId, afterId } = {}) {
  await assertUserCanMutate(userId)
  const task = await getOwnedTask(userId, taskId)

  const targetStatus = normalizeStatus(status ?? task.status)
  if (!targetStatus) throw Object.assign(new Error('Invalid task status'), { status: 400 })

  const neighborIds = [beforeId, afterId].filter((id) => id && id !== taskId)
  const neighbors = neighborIds.length
    ? await prisma.task.findMany({
        where: { id: { in: neighborIds }, projectId: task.projectId, status: targetStatus },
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

  if (before && after && Math.abs(before.position - after.position) < MIN_POSITION_GAP) {
    await rebalanceColumn(task.projectId, targetStatus)
    const refreshed = await prisma.task.findMany({
      where: { id: { in: [before.id, after.id] } },
      select: { id: true, position: true },
    })
    const refreshedById = new Map((refreshed || []).map((n) => [n.id, n]))
    position = computePositionBetween(refreshedById.get(before.id), refreshedById.get(after.id))
  }

  const updateData = { status: targetStatus, position }
  // Dragging an archived task out of Done puts it back on the active board.
  if (targetStatus !== 'DONE' && task.archivedAt) updateData.archivedAt = null

  return prisma.task.update({
    where: { id: taskId },
    data: updateData,
    include: taskInclude(),
  })
}

/**
 * Cross-project "My Tasks": active tasks assigned to the user, inside projects the user owns.
 * Board cards keep their project key (e.g. APP-12) so a single board spans all projects.
 */
export async function listMyTasks(userId, { scope = 'assigned', limit = 500, offset = 0 } = {}) {
  const where =
    scope === 'all'
      ? {
          project: { userId },
          archivedAt: null,
          OR: [{ assigneeId: userId }, { userId }],
        }
      : {
          project: { userId },
          assigneeId: userId,
          archivedAt: null,
        }

  const [tasks, total, grouped] = await Promise.all([
    prisma.task.findMany({
      where,
      include: taskInclude(),
      orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
      take: limit,
      skip: offset,
    }),
    prisma.task.count({ where }),
    prisma.task.groupBy({
      by: ['status'],
      where,
      _count: { _all: true },
    }),
  ])

  const counts = Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]))
  for (const row of grouped || []) {
    if (row?.status && row.status in counts) counts[row.status] = row._count?._all ?? 0
  }

  return { tasks, total, limit, offset, counts }
}

/** QA writers that can be picked as task assignee (ADMIN / LEAD / USER, active only). */
export async function listAssignees() {
  return prisma.user.findMany({
    where: { isActive: true, role: { in: QA_WRITER_ROLES } },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: 'asc' },
  })
}





