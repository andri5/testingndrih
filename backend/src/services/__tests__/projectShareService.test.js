import {
  createProjectShare,
  getPublicSharedProject,
  revokeProjectShare,
} from '../projectShareService.js'
import { prisma } from '../../lib/prisma.js'

jest.mock('../../lib/prisma.js')

describe('projectShareService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.user.findUnique.mockResolvedValue({ role: 'USER' })
  })

  describe('createProjectShare', () => {
    it('creates a share link with a public board path', async () => {
      prisma.project.findFirst.mockResolvedValue({ id: 'p1', key: 'APP', name: 'App' })
      prisma.projectShareLink.create.mockResolvedValue({
        id: 'share-1',
        prefix: 'tsnproj_abc…',
        expiresAt: new Date(),
        projectId: 'p1',
      })

      const result = await createProjectShare('user-1', 'p1', { expiresInDays: 30 }, 'https://app.test')

      expect(result.shareUrl).toMatch(/^https:\/\/app\.test\/share\/projects\/tsnproj_/)
      expect(prisma.projectShareLink.create).toHaveBeenCalled()
    })
  })

  describe('getPublicSharedProject', () => {
    it('returns the project with its active tasks and per-status counts', async () => {
      prisma.projectShareLink.findUnique.mockResolvedValue({
        id: 'share-1',
        tokenHash: 'hash',
        projectId: 'p1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
      })
      prisma.project.findUnique.mockResolvedValue({ id: 'p1', key: 'APP', name: 'App' })
      prisma.task.findMany.mockResolvedValue([
        { id: 't1', status: 'TODO' },
        { id: 't2', status: 'DONE' },
      ])
      prisma.projectShareLink.update.mockResolvedValue({ id: 'share-1' })

      const data = await getPublicSharedProject('tsnproj_abc')

      expect(data.project.key).toBe('APP')
      expect(data.tasks).toHaveLength(2)
      expect(data.counts.TODO).toBe(1)
      expect(data.counts.DONE).toBe(1)
    })

    it('selects linked bug + test-case attachments so documents can be viewed/downloaded', async () => {
      prisma.projectShareLink.findUnique.mockResolvedValue({
        id: 'share-1',
        tokenHash: 'hash',
        projectId: 'p1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
      })
      prisma.project.findUnique.mockResolvedValue({ id: 'p1', key: 'APP', name: 'App' })
      prisma.task.findMany.mockResolvedValue([])
      prisma.projectShareLink.update.mockResolvedValue({ id: 'share-1' })

      await getPublicSharedProject('tsnproj_abc')

      const { select } = prisma.task.findMany.mock.calls[0][0]
      const attachmentSelect = {
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        url: true,
      }
      expect(select.issue.select.attachments.select).toEqual(attachmentSelect)
      expect(select.issue.select.attachments.orderBy).toEqual({ createdAt: 'asc' })
      // Case-level files only — step attachments stay private to the case detail page
      expect(select.scenario.select.attachments.where).toEqual({ testStepId: null })
      expect(select.scenario.select.attachments.select).toEqual(attachmentSelect)
    })

    it('keeps sub-tasks off the columns and exposes them on their parent card', async () => {
      prisma.projectShareLink.findUnique.mockResolvedValue({
        id: 'share-1',
        tokenHash: 'hash',
        projectId: 'p1',
        revokedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
      })
      prisma.project.findUnique.mockResolvedValue({ id: 'p1', key: 'APP', name: 'App' })
      prisma.task.findMany.mockResolvedValue([])
      prisma.projectShareLink.update.mockResolvedValue({ id: 'share-1' })

      await getPublicSharedProject('tsnproj_abc')

      const { where, select } = prisma.task.findMany.mock.calls[0][0]
      expect(where).toEqual({ projectId: 'p1', archivedAt: null, parentId: null })
      expect(select.subtasks.select).toEqual({
        id: true,
        projectNumber: true,
        title: true,
        status: true,
        priority: true,
      })
      // Files uploaded straight onto the task card are shared too
      expect(select.attachments.select).toEqual({
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        url: true,
      })
    })

    it('rejects a revoked link with 404', async () => {
      prisma.projectShareLink.findUnique.mockResolvedValue({
        id: 'share-1',
        tokenHash: 'hash',
        projectId: 'p1',
        revokedAt: new Date(),
        expiresAt: null,
      })

      await expect(getPublicSharedProject('tsnproj_abc')).rejects.toMatchObject({ status: 404 })
    })
  })

  describe('revokeProjectShare', () => {
    it('revokes an active link', async () => {
      prisma.projectShareLink.findFirst.mockResolvedValue({
        id: 'share-1',
        projectId: 'p1',
        revokedAt: null,
      })
      prisma.projectShareLink.update.mockResolvedValue({ id: 'share-1', revokedAt: new Date() })

      await revokeProjectShare('user-1', 'p1', 'share-1')

      expect(prisma.projectShareLink.update).toHaveBeenCalledWith({
        where: { id: 'share-1' },
        data: { revokedAt: expect.any(Date) },
      })
    })
  })
})
