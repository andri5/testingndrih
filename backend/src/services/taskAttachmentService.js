import fs from 'fs/promises'
import path from 'path'
import { prisma } from '../lib/prisma.js'
import { assertCanMutateQa } from '../constants/roles.js'
import { ALLOWED_MIME, normalizeAttachmentMime } from '../utils/attachmentMime.js'

async function assertUserCanMutateQa(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  })
  assertCanMutateQa(user?.role)
}

/** Mirrors scenarioAttachmentService: resolved from the backend working directory. */
export const TASK_ATTACHMENTS_DIR = path.resolve(process.cwd(), 'uploads/task-attachments')

const MAX_FILES_PER_TASK = 8
const MAX_FILE_BYTES = 8 * 1024 * 1024 // 8 MB
const ALLOWED_MIME_HINT =
  'gambar (PNG/JPG/WEBP/GIF), PDF, Excel (.xls/.xlsx), CSV, PowerPoint (.ppt/.pptx), atau Word (.doc/.docx)'

function safeName(originalName = 'file') {
  return String(originalName)
    .replace(/[^\w.\-()+ ]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 120)
}

async function ensureTaskAttachmentDir() {
  await fs.mkdir(TASK_ATTACHMENTS_DIR, { recursive: true })
}

/** A task is owned when its project belongs to the user (IDOR guard, same rule as taskService). */
async function assertTaskOwned(userId, taskId) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, project: { userId } },
    select: { id: true },
  })
  if (!task) {
    throw Object.assign(new Error('Task not found'), { status: 404 })
  }
  return task
}

/**
 * Save uploaded multer files onto a task the user owns.
 * @param {string} userId
 * @param {string} taskId
 * @param {Express.Multer.File[]} files
 */
export async function addTaskAttachments(userId, taskId, files = []) {
  await assertUserCanMutateQa(userId)
  await assertTaskOwned(userId, taskId)

  const existing = await prisma.taskAttachment.count({ where: { taskId } })
  const incoming = Array.isArray(files) ? files.filter(Boolean) : []
  if (incoming.length === 0) {
    throw Object.assign(new Error('No files uploaded'), { status: 400 })
  }
  if (existing + incoming.length > MAX_FILES_PER_TASK) {
    throw Object.assign(
      new Error(`Maksimal ${MAX_FILES_PER_TASK} lampiran per task`),
      { status: 400 }
    )
  }

  await ensureTaskAttachmentDir()
  const taskDir = path.join(TASK_ATTACHMENTS_DIR, taskId)
  await fs.mkdir(taskDir, { recursive: true })

  const created = []
  for (const file of incoming) {
    const mime = normalizeAttachmentMime(file.mimetype, file.originalname)
    if (!ALLOWED_MIME.has(mime)) {
      throw Object.assign(
        new Error(`Tipe file tidak didukung: ${file.originalname}. Pakai ${ALLOWED_MIME_HINT}.`),
        { status: 400 }
      )
    }
    if (file.size > MAX_FILE_BYTES) {
      throw Object.assign(
        new Error(`File terlalu besar (max 8MB): ${file.originalname}`),
        { status: 400 }
      )
    }

    const stored = `${Date.now()}-${safeName(file.originalname)}`
    const diskPath = path.join(taskDir, stored)
    const buffer = file.buffer || (file.path ? await fs.readFile(file.path) : null)
    if (!buffer) {
      throw Object.assign(new Error('Upload buffer kosong'), { status: 400 })
    }
    await fs.writeFile(diskPath, buffer)

    const url = `/api/task-attachments/${taskId}/${encodeURIComponent(stored)}`
    const row = await prisma.taskAttachment.create({
      data: {
        taskId,
        filename: stored,
        originalName: file.originalname || stored,
        mimeType: mime,
        size: file.size || buffer.length,
        url,
        uploadedById: userId,
      },
    })
    created.push(row)
  }

  return created
}

export async function deleteTaskAttachment(userId, taskId, attachmentId) {
  await assertUserCanMutateQa(userId)
  await assertTaskOwned(userId, taskId)
  const row = await prisma.taskAttachment.findFirst({
    where: { id: attachmentId, taskId },
  })
  if (!row) {
    throw Object.assign(new Error('Attachment not found'), { status: 404 })
  }

  await fs.unlink(path.join(TASK_ATTACHMENTS_DIR, taskId, row.filename)).catch(() => {})
  await prisma.taskAttachment.delete({ where: { id: attachmentId } })
  return { ok: true }
}

/**
 * Best-effort removal of the files on disk for a task that has just been deleted
 * (the rows themselves went away through the task_attachments FK cascade).
 */
export async function removeTaskAttachmentDir(taskId) {
  if (!taskId) return
  await fs.rm(path.join(TASK_ATTACHMENTS_DIR, taskId), { recursive: true, force: true })
}

/**
 * Remove the attachment folders of every task that just got deleted.
 * Sub-tasks cascade away with their parent, so their files must be cleared too.
 * @param {string[]} taskIds
 */
export async function removeTaskAttachmentDirs(taskIds = []) {
  const ids = [...new Set((Array.isArray(taskIds) ? taskIds : []).filter(Boolean))]
  await Promise.all(ids.map((taskId) => removeTaskAttachmentDir(taskId)))
}

export { MAX_FILE_BYTES, ALLOWED_MIME, MAX_FILES_PER_TASK }
