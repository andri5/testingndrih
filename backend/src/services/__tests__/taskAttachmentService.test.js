jest.mock('../../lib/prisma.js', () => ({
  prisma: {
    user: { findUnique: jest.fn() },
    task: { findFirst: jest.fn() },
    taskAttachment: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
    },
  },
}))

jest.mock('fs/promises', () => ({
  mkdir: jest.fn(),
  writeFile: jest.fn(),
  unlink: jest.fn(),
  rm: jest.fn(),
}))

import fs from 'fs/promises'
import { prisma } from '../../lib/prisma.js'
import {
  addTaskAttachments,
  deleteTaskAttachment,
  removeTaskAttachmentDir,
  removeTaskAttachmentDirs,
} from '../taskAttachmentService.js'

function upload(originalname, mimetype = 'application/octet-stream', size = 1024) {
  return { originalname, mimetype, size, buffer: Buffer.from('file-bytes') }
}

describe('taskAttachmentService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.user.findUnique.mockResolvedValue({ role: 'USER' })
    prisma.task.findFirst.mockResolvedValue({ id: 't1' })
    prisma.taskAttachment.count.mockResolvedValue(0)
    prisma.taskAttachment.create.mockImplementation(async ({ data }) => ({ id: 'a1', ...data }))
    fs.mkdir.mockResolvedValue(undefined)
    fs.writeFile.mockResolvedValue(undefined)
    fs.unlink.mockResolvedValue(undefined)
    fs.rm.mockResolvedValue(undefined)
  })

  it('stores an uploaded document on disk and returns a task attachment url', async () => {
    const [row] = await addTaskAttachments('user-1', 't1', [upload('laporan.pdf', 'application/pdf')])

    expect(row.originalName).toBe('laporan.pdf')
    expect(row.mimeType).toBe('application/pdf')
    expect(row.url).toMatch(/^\/api\/task-attachments\/t1\/.+-laporan\.pdf$/)
    expect(row.taskId).toBe('t1')
    expect(fs.writeFile).toHaveBeenCalled()
  })

  it('maps generic mimes from the extension so pptx + csv stay viewable', async () => {
    const rows = await addTaskAttachments('user-1', 't1', [
      upload('deck.pptx'),
      upload('data.csv'),
    ])

    expect(rows[0].mimeType).toBe(
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    )
    expect(rows[1].mimeType).toBe('text/csv')
  })

  it('rejects a file type that is not an image / PDF / Office document', async () => {
    await expect(
      addTaskAttachments('user-1', 't1', [upload('setup.exe', 'application/x-msdownload')])
    ).rejects.toMatchObject({ status: 400 })
    expect(prisma.taskAttachment.create).not.toHaveBeenCalled()
  })

  it('rejects a file bigger than 8 MB', async () => {
    await expect(
      addTaskAttachments('user-1', 't1', [upload('big.pdf', 'application/pdf', 9 * 1024 * 1024)])
    ).rejects.toMatchObject({ status: 400 })
  })

  it('caps a task at 8 attachments', async () => {
    prisma.taskAttachment.count.mockResolvedValue(8)

    await expect(
      addTaskAttachments('user-1', 't1', [upload('extra.pdf', 'application/pdf')])
    ).rejects.toMatchObject({ status: 400 })
  })

  it('is forbidden for VIEWER', async () => {
    prisma.user.findUnique.mockResolvedValue({ role: 'VIEWER' })

    await expect(
      addTaskAttachments('viewer-1', 't1', [upload('a.pdf', 'application/pdf')])
    ).rejects.toMatchObject({ status: 403 })
    expect(prisma.taskAttachment.create).not.toHaveBeenCalled()
  })

  it('throws 404 when the task lives in another user project', async () => {
    prisma.task.findFirst.mockResolvedValue(null)

    await expect(
      addTaskAttachments('user-1', 'foreign', [upload('a.pdf', 'application/pdf')])
    ).rejects.toMatchObject({ status: 404 })
  })

  it('deletes an attachment row together with its file', async () => {
    prisma.taskAttachment.findFirst.mockResolvedValue({ id: 'a1', filename: '123-a.pdf' })
    prisma.taskAttachment.delete.mockResolvedValue({ id: 'a1' })

    const result = await deleteTaskAttachment('user-1', 't1', 'a1')

    expect(result).toEqual({ ok: true })
    expect(fs.unlink).toHaveBeenCalled()
    expect(prisma.taskAttachment.delete).toHaveBeenCalledWith({ where: { id: 'a1' } })
  })

  it('throws 404 when deleting an attachment of another task', async () => {
    prisma.taskAttachment.findFirst.mockResolvedValue(null)

    await expect(deleteTaskAttachment('user-1', 't1', 'a9')).rejects.toMatchObject({
      status: 404,
    })
  })

  it('removes the whole folder when the task is deleted', async () => {
    await removeTaskAttachmentDir('t1')

    expect(fs.rm).toHaveBeenCalledWith(
      expect.stringContaining('t1'),
      { recursive: true, force: true }
    )
  })

  it('removes the parent folder together with every cascaded sub-task folder', async () => {
    await removeTaskAttachmentDirs(['t1', 'sub-1', 'sub-2', 'sub-1', null])

    expect(fs.rm).toHaveBeenCalledTimes(3)
    expect(fs.rm).toHaveBeenCalledWith(expect.stringContaining('t1'), {
      recursive: true,
      force: true,
    })
    expect(fs.rm).toHaveBeenCalledWith(expect.stringContaining('sub-1'), {
      recursive: true,
      force: true,
    })
    expect(fs.rm).toHaveBeenCalledWith(expect.stringContaining('sub-2'), {
      recursive: true,
      force: true,
    })
  })
})
