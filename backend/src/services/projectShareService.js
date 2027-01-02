/**
 * Shareable project-board links (read-only report view, no login) — same model as bug shares.
 */
import crypto from 'crypto'
import { prisma } from '../lib/prisma.js'
import { assertCanMutateQa } from '../constants/roles.js'

const TOKEN_PREFIX = 'tsnproj_'
const DEFAULT_EXPIRES_DAYS = 30
const MAX_EXPIRES_DAYS = 90

async function assertUserCanMutate(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })
  assertCanMutateQa(user?.role)
}

async function getOwnedProject(userId, projectId) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId },
    select: { id: true, key: true, name: true },
  })
  if (!project) {
    const err = new Error('Project not found')
    err.status = 404
    throw err
  }
  return project
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function generateShareToken() {
  return `${TOKEN_PREFIX}${crypto.randomBytes(32).toString('hex')}`
}

function clampExpiresDays(value) {
  const n = Number(value)
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_EXPIRES_DAYS
  return Math.min(Math.floor(n), MAX_EXPIRES_DAYS)
}

function serializeShareMeta(row) {
  if (!row) return null
  return {
    id: row.id,
    prefix: row.prefix,
    expiresAt: row.expiresAt?.toISOString?.() || row.expiresAt || null,
    revokedAt: row.revokedAt?.toISOString?.() || row.revokedAt || null,
    lastAccessedAt: row.lastAccessedAt?.toISOString?.() || row.lastAccessedAt || null,
    createdAt: row.createdAt?.toISOString?.() || row.createdAt,
    projectId: row.projectId,
  }
}

export async function createProjectShare(userId, projectId, { expiresInDays } = {}, baseUrl = '') {
  await assertUserCanMutate(userId)
  await getOwnedProject(userId, projectId)

  const days = clampExpiresDays(expiresInDays)
  const token = generateShareToken()
  const tokenHash = hashToken(token)
  const prefix = `${token.slice(0, 12)}…`
  const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000)

  const row = await prisma.projectShareLink.create({
    data: { projectId, createdByUserId: userId, tokenHash, prefix, expiresAt },
  })

  const origin = String(baseUrl || '').replace(/\/$/, '')
  const sharePath = `/share/projects/${token}`
  const shareUrl = origin ? `${origin}${sharePath}` : sharePath

  return { token, shareUrl, sharePath, share: serializeShareMeta(row) }
}

export async function listProjectShares(userId, projectId) {
  await getOwnedProject(userId, projectId)
  const rows = await prisma.projectShareLink.findMany({
    where: { projectId, createdByUserId: userId },
    orderBy: { createdAt: 'desc' },
  })
  return rows.map(serializeShareMeta)
}

export async function revokeProjectShare(userId, projectId, shareId) {
  await assertUserCanMutate(userId)
  const share = await prisma.projectShareLink.findFirst({
    where: { id: shareId, projectId, createdByUserId: userId, revokedAt: null },
  })
  if (!share) {
    const err = new Error('Share link not found')
    err.status = 404
    throw err
  }
  const updated = await prisma.projectShareLink.update({
    where: { id: shareId },
    data: { revokedAt: new Date() },
  })
  return serializeShareMeta(updated)
}

/** Validate the raw token and return the active share row (404 revoked/unknown, 410 expired). */
async function findActiveShare(rawToken) {
  if (!rawToken || !String(rawToken).startsWith(TOKEN_PREFIX)) {
    const err = new Error('Invalid or expired share link')
    err.status = 404
    throw err
  }

  const tokenHash = hashToken(String(rawToken))
  const share = await prisma.projectShareLink.findUnique({ where: { tokenHash } })

  if (!share || share.revokedAt) {
    const err = new Error('Invalid or expired share link')
    err.status = 404
    throw err
  }
  if (share.expiresAt && share.expiresAt < new Date()) {
    const err = new Error('This share link has expired')
    err.status = 410
    throw err
  }
  return share
}

/** Public read-only board: the project + its active tasks grouped for the shared report. */
export async function getPublicSharedProject(rawToken) {
  const share = await findActiveShare(rawToken)

  const project = await prisma.project.findUnique({
    where: { id: share.projectId },
    select: { id: true, key: true, name: true },
  })
  if (!project) {
    const err = new Error('Project not found')
    err.status = 404
    throw err
  }

  const tasks = await prisma.task.findMany({
    // Sub-tasks ride along on their parent card, so only root cards get a column slot.
    where: { projectId: project.id, archivedAt: null, parentId: null },
    orderBy: [{ position: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      title: true,
      description: true,
      status: true,
      priority: true,
      tags: true,
      dueDate: true,
      projectNumber: true,
      number: true,
      createdAt: true,
      project: { select: { key: true } },
      assignee: { select: { name: true } },
      subtasks: {
        where: { archivedAt: null },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, projectNumber: true, title: true, status: true, priority: true },
      },
      // Files uploaded straight onto the task card (shared with the reviewers).
      attachments: {
        orderBy: { createdAt: 'asc' },
        select: { id: true, originalName: true, mimeType: true, size: true, url: true },
      },
      scenario: {
        select: {
          name: true,
          // Case-level documents (PDF/Excel/PPT) so the public drawer can view + download them.
          attachments: {
            where: { testStepId: null },
            orderBy: { createdAt: 'asc' },
            select: { id: true, originalName: true, mimeType: true, size: true, url: true },
          },
        },
      },
      issue: {
        select: {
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
    },
  })

  const counts = { BACKLOG: 0, TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 }
  for (const t of tasks) {
    if (t.status && t.status in counts) counts[t.status] += 1
  }

  await prisma.projectShareLink
    .update({ where: { id: share.id }, data: { lastAccessedAt: new Date() } })
    .catch(() => {})

  return {
    share: { id: share.id, expiresAt: share.expiresAt?.toISOString?.() || share.expiresAt || null },
    project,
    tasks,
    counts,
  }
}
