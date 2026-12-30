import {
  listProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
} from '../projectService.js'
import { prisma } from '../../lib/prisma.js'

jest.mock('../../lib/prisma.js')

describe('projectService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.user.findUnique.mockResolvedValue({ role: 'USER' })
  })

  describe('listProjects', () => {
    it('returns projects with per-status task counts', async () => {
      prisma.project.findMany.mockResolvedValue([
        { id: 'p1', key: 'APP', name: 'App', userId: 'user-1' },
      ])
      prisma.task.groupBy.mockResolvedValue([
        { projectId: 'p1', status: 'TODO', _count: { _all: 2 } },
        { projectId: 'p1', status: 'IN_PROGRESS', _count: { _all: 1 } },
      ])

      const result = await listProjects('user-1')

      expect(result).toHaveLength(1)
      expect(result[0].taskCounts).toEqual({
        BACKLOG: 0,
        TODO: 2,
        IN_PROGRESS: 1,
        IN_REVIEW: 0,
        DONE: 0,
      })
      expect(result[0].totalTasks).toBe(3)
      expect(prisma.task.groupBy.mock.calls[0][0].where).toEqual({
        projectId: { in: ['p1'] },
        archivedAt: null,
      })
    })
  })

  describe('createProject', () => {
    it('normalizes key and name and creates the project', async () => {
      prisma.project.findFirst.mockResolvedValue(null)
      prisma.project.create.mockResolvedValue({ id: 'p1' })

      await createProject('user-1', {
        key: ' app ',
        name: '  App   Mobile  ',
        color: '#123456',
      })

      expect(prisma.project.create).toHaveBeenCalledWith({
        data: {
          key: 'APP',
          name: 'App Mobile',
          description: null,
          color: '#123456',
          userId: 'user-1',
        },
      })
    })

    it('rejects a duplicate project key', async () => {
      prisma.project.findFirst.mockResolvedValue({ id: 'existing' })

      await expect(createProject('user-1', { key: 'APP', name: 'App' })).rejects.toMatchObject({
        status: 400,
      })
      expect(prisma.project.create).not.toHaveBeenCalled()
    })

    it('rejects an invalid color', async () => {
      await expect(
        createProject('user-1', { key: 'APP', name: 'App', color: 'red' })
      ).rejects.toMatchObject({ status: 400 })
    })

    it('is forbidden for VIEWER', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'VIEWER' })

      await expect(createProject('viewer-1', { key: 'APP', name: 'App' })).rejects.toMatchObject({
        status: 403,
      })
      expect(prisma.project.create).not.toHaveBeenCalled()
    })
  })

  describe('getProject / updateProject / deleteProject', () => {
    it('throws 404 for a project the user does not own', async () => {
      prisma.project.findFirst.mockResolvedValue(null)

      await expect(getProject('user-1', 'foreign')).rejects.toMatchObject({ status: 404 })
      await expect(updateProject('user-1', 'foreign', { name: 'X' })).rejects.toMatchObject({
        status: 404,
      })
    })

    it('updates archiving flag', async () => {
      prisma.project.findFirst.mockResolvedValue({ id: 'p1', userId: 'user-1' })
      prisma.project.update.mockResolvedValue({ id: 'p1', isArchived: true })

      await updateProject('user-1', 'p1', { isArchived: true })

      expect(prisma.project.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { isArchived: true },
      })
    })

    it('deletes a project (cascading tasks)', async () => {
      prisma.project.findFirst.mockResolvedValue({ id: 'p1', userId: 'user-1' })
      prisma.project.delete.mockResolvedValue({ id: 'p1' })

      const result = await deleteProject('user-1', 'p1')

      expect(result).toEqual({ deleted: true })
      expect(prisma.project.delete).toHaveBeenCalledWith({ where: { id: 'p1' } })
    })
  })
})
