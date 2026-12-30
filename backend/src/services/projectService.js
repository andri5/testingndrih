import { prisma } from '../lib/prisma.js'
import { assertCanMutateQa } from '../constants/roles.js'

export const KEY_MAX_LENGTH = 6
const NAME_MAX_LENGTH = 80
const DESCRIPTION_MAX_LENGTH = 2000
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/

const TASK_STATUSES = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE']

/** Short board key: uppercase alphanumeric (e.g. "APP"), 1–6 chars. */
function normalizeKey(value) {
  const key = String(value ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!key) throw Object.assign(new Error('Project key is required'), { status: 400 })
  if (key.length > KEY_MAX_LENGTH) {
    throw Object.assign(new Error(`Project key must be ${KEY_MAX_LENGTH} characters or less`), {
      status: 400,
    })
  }
  return key
}

function normalizeName(value) {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ')
  if (!name) throw Object.assign(new Error('Project name is required'), { status: 400 })
  if (name.length > NAME_MAX_LENGTH) {
    throw Object.assign(new Error(`Project name must be ${NAME_MAX_LENGTH} characters or less`), {
      status: 400,
    })
  }
  return name
}

function normalizeDescription(value) {
  if (value === null || value === undefined) return null
  const description = String(value).trim()
  if (!description) return null
  if (description.length > DESCRIPTION_MAX_LENGTH) {
    throw Object.assign(
      new Error(`Project description must be ${DESCRIPTION_MAX_LENGTH} characters or less`),
      { status: 400 }
    )
  }
  return description
}

function normalizeColor(value) {
  if (value === null || value === undefined || value === '') return null
  const color = String(value).trim()
  if (color && !COLOR_PATTERN.test(color)) {
    throw Object.assign(new Error('Project color must be a hex color like #0F766E'), {
      status: 400,
    })
  }
  return color || null
}

async function assertUserCanMutate(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })
  assertCanMutateQa(user?.role)
}

/** Fetch a project the user owns, or throw 404 (IDOR guard). */
async function getOwnedProject(userId, projectId) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
  })
  if (!project) {
    throw Object.assign(new Error('Project not found'), { status: 404 })
  }
  return project
}

function emptyTaskCounts() {
  return Object.fromEntries(TASK_STATUSES.map((s) => [s, 0]))
}

export async function listProjects(userId, { includeArchived = false } = {}) {
  const projects = await prisma.project.findMany({
    where: { userId, ...(includeArchived ? {} : { isArchived: false }) },
    orderBy: { createdAt: 'desc' },
  })

  const projectIds = projects.map((p) => p.id)
  const grouped = projectIds.length
    ? await prisma.task.groupBy({
        by: ['projectId', 'status'],
        where: { projectId: { in: projectIds }, archivedAt: null },
        _count: { _all: true },
      })
    : []

  const countsByProject = new Map()
  for (const row of grouped || []) {
    if (!row?.projectId || !row?.status) continue
    if (!countsByProject.has(row.projectId)) countsByProject.set(row.projectId, emptyTaskCounts())
    const counts = countsByProject.get(row.projectId)
    if (row.status in counts) counts[row.status] = row._count?._all ?? 0
  }

  return projects.map((project) => {
    const counts = countsByProject.get(project.id) || emptyTaskCounts()
    return {
      ...project,
      taskCounts: counts,
      totalTasks: TASK_STATUSES.reduce((sum, s) => sum + (counts[s] || 0), 0),
    }
  })
}

export async function getProject(userId, projectId) {
  return getOwnedProject(userId, projectId)
}

export async function createProject(userId, data = {}) {
  await assertUserCanMutate(userId)
  const key = normalizeKey(data.key)
  const name = normalizeName(data.name)

  const existing = await prisma.project.findFirst({
    where: { userId, key },
    select: { id: true },
  })
  if (existing) {
    throw Object.assign(new Error(`Project key "${key}" is already used`), { status: 400 })
  }

  return prisma.project.create({
    data: {
      key,
      name,
      description: normalizeDescription(data.description),
      color: normalizeColor(data.color) || '#0F766E',
      userId,
    },
  })
}

export async function updateProject(userId, projectId, data = {}) {
  await assertUserCanMutate(userId)
  await getOwnedProject(userId, projectId)

  const payload = {}
  if (data.name !== undefined) payload.name = normalizeName(data.name)
  if (data.description !== undefined) payload.description = normalizeDescription(data.description)
  if (data.color !== undefined) payload.color = normalizeColor(data.color)
  if (data.key !== undefined) {
    const key = normalizeKey(data.key)
    const clash = await prisma.project.findFirst({
      where: { userId, key, id: { not: projectId } },
      select: { id: true },
    })
    if (clash) {
      throw Object.assign(new Error(`Project key "${key}" is already used`), { status: 400 })
    }
    payload.key = key
  }
  if (data.isArchived !== undefined) {
    if (typeof data.isArchived !== 'boolean') {
      throw Object.assign(new Error('Invalid isArchived flag'), { status: 400 })
    }
    payload.isArchived = data.isArchived
  }

  return prisma.project.update({ where: { id: projectId }, data: payload })
}

export async function deleteProject(userId, projectId) {
  await assertUserCanMutate(userId)
  await getOwnedProject(userId, projectId)
  await prisma.project.delete({ where: { id: projectId } })
  return { deleted: true }
}
