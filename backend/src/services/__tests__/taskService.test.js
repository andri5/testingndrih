import {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
  listAssignees,
  listMyTasks,
} from '../taskService.js'
import { prisma } from '../../lib/prisma.js'

jest.mock('../../lib/prisma.js')

const ownedProject = { id: 'p1', key: 'APP', name: 'App' }

describe('taskService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.user.findUnique.mockResolvedValue({ role: 'USER' })
    prisma.project.findFirst.mockResolvedValue(ownedProject)
  })

  describe('listTasks', () => {
    it('returns tasks, counts and the project echo', async () => {
      prisma.task.findMany.mockResolvedValue([{ id: 't1' }])
      prisma.task.count.mockResolvedValueOnce(1).mockResolvedValueOnce(0)
      prisma.task.groupBy.mockResolvedValue([{ status: 'TODO', _count: { _all: 1 } }])

      const result = await listTasks('user-1', 'p1', { sort: 'board' })

      expect(result.tasks).toHaveLength(1)
      expect(result.total).toBe(1)
      expect(result.counts.TODO).toBe(1)
      expect(result.archivedCount).toBe(0)
      expect(result.project).toEqual({ id: 'p1', key: 'APP', name: 'App' })
      expect(prisma.task.findMany.mock.calls[0][0].orderBy).toEqual([
        { position: 'asc' },
        { createdAt: 'desc' },
      ])
    })

    it('throws 404 for a project the user does not own', async () => {
      prisma.project.findFirst.mockResolvedValue(null)

      await expect(listTasks('user-1', 'foreign')).rejects.toMatchObject({ status: 404 })
    })
  })

  describe('createTask', () => {
    it('creates a task with normalized fields and lands on top of the column', async () => {
      prisma.task.aggregate.mockResolvedValue({ _min: { position: -1 } })
      prisma.project.update.mockResolvedValue({ taskCounter: 1 })
      prisma.task.create.mockResolvedValue({ id: 't1' })

      await createTask('user-1', 'p1', {
        title: '  Do   thing ',
        status: 'todo',
        priority: 'high',
        tags: ['a', 'A', 'b'],
      })

      const data = prisma.task.create.mock.calls[0][0].data
      expect(data).toEqual(
        expect.objectContaining({
          title: 'Do thing',
          status: 'TODO',
          priority: 'HIGH',
          position: -2,
          tags: ['a', 'b'],
          projectNumber: 1,
          projectId: 'p1',
          userId: 'user-1',
        })
      )
      expect(prisma.project.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { taskCounter: { increment: 1 } },
        select: { taskCounter: true },
      })
      expect(prisma.task.aggregate).toHaveBeenCalledWith({
        where: { projectId: 'p1', status: 'TODO' },
        _min: { position: true },
      })
    })

    it('links an owned scenario and issue', async () => {
      prisma.task.aggregate.mockResolvedValue({ _min: { position: null } })
      prisma.project.update.mockResolvedValue({ taskCounter: 4 })
      prisma.task.create.mockResolvedValue({ id: 't1' })
      prisma.scenario.findFirst.mockResolvedValue({ id: 's1' })
      prisma.issue.findFirst.mockResolvedValue({ id: 'i1' })

      await createTask('user-1', 'p1', {
        title: 'Track bug',
        scenarioId: 's1',
        issueId: 'i1',
      })

      const data = prisma.task.create.mock.calls[0][0].data
      expect(data.scenarioId).toBe('s1')
      expect(data.issueId).toBe('i1')
      expect(data.projectNumber).toBe(4)
    })

    it('rejects linking a scenario the user does not own', async () => {
      prisma.scenario.findFirst.mockResolvedValue(null)

      await expect(
        createTask('user-1', 'p1', { title: 'X', scenarioId: 'foreign' })
      ).rejects.toMatchObject({ status: 404 })
      expect(prisma.task.create).not.toHaveBeenCalled()
    })

    it('is forbidden for VIEWER', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'VIEWER' })

      await expect(createTask('viewer-1', 'p1', { title: 'X' })).rejects.toMatchObject({
        status: 403,
      })
      expect(prisma.task.create).not.toHaveBeenCalled()
    })

    it('creates a sub-task under a parent card and inherits its status', async () => {
      prisma.task.findFirst.mockResolvedValue({
        id: 'parent-1',
        parentId: null,
        status: 'IN_PROGRESS',
        archivedAt: null,
      })
      prisma.task.aggregate.mockResolvedValue({ _max: { position: 2 } })
      prisma.project.update.mockResolvedValue({ taskCounter: 7 })
      prisma.task.create.mockResolvedValue({ id: 'sub-1' })

      await createTask('user-1', 'p1', { title: 'Sub task', parentId: 'parent-1' })

      const data = prisma.task.create.mock.calls[0][0].data
      expect(data.parentId).toBe('parent-1')
      expect(data.status).toBe('IN_PROGRESS')
      expect(data.position).toBe(3)
      expect(prisma.task.aggregate).toHaveBeenCalledWith({
        where: { parentId: 'parent-1' },
        _max: { position: true },
      })
    })

    it('rejects nesting a sub-task under another sub-task', async () => {
      prisma.task.findFirst.mockResolvedValue({
        id: 'sub-1',
        parentId: 'parent-1',
        status: 'TODO',
        archivedAt: null,
      })

      await expect(
        createTask('user-1', 'p1', { title: 'Too deep', parentId: 'sub-1' })
      ).rejects.toMatchObject({ status: 400 })
      expect(prisma.task.create).not.toHaveBeenCalled()
    })

    it('throws 404 for a parent task outside the project', async () => {
      prisma.task.findFirst.mockResolvedValue(null)

      await expect(
        createTask('user-1', 'p1', { title: 'Sub task', parentId: 'foreign' })
      ).rejects.toMatchObject({ status: 404 })
    })
  })

  describe('getTaskById / deleteTask', () => {
    it('returns a task owned via its project', async () => {
      prisma.task.findFirst.mockResolvedValue({ id: 't1', project: { userId: 'user-1' } })

      const result = await getTaskById('user-1', 't1')

      expect(result.id).toBe('t1')
    })

    it('throws 404 for a task in someone else\'s project', async () => {
      prisma.task.findFirst.mockResolvedValue(null)

      await expect(getTaskById('user-1', 'foreign')).rejects.toMatchObject({ status: 404 })
    })

    it('deletes a task', async () => {
      prisma.task.findFirst.mockResolvedValue({ id: 't1', project: { userId: 'user-1' } })
      prisma.task.findMany.mockResolvedValue([])
      prisma.task.delete.mockResolvedValue({ id: 't1' })

      const result = await deleteTask('user-1', 't1')

      expect(result).toEqual({ deleted: true, deletedTaskIds: ['t1'] })
    })

    it('returns sub-task ids that cascade away so their attachment files can be cleaned', async () => {
      prisma.task.findFirst.mockResolvedValue({ id: 't1', project: { userId: 'user-1' } })
      prisma.task.findMany.mockResolvedValue([{ id: 'sub-1' }, { id: 'sub-2' }])
      prisma.task.delete.mockResolvedValue({ id: 't1' })

      const result = await deleteTask('user-1', 't1')

      expect(prisma.task.findMany).toHaveBeenCalledWith({
        where: { parentId: 't1' },
        select: { id: true },
      })
      expect(result).toEqual({ deleted: true, deletedTaskIds: ['t1', 'sub-1', 'sub-2'] })
    })
  })

  describe('updateTask', () => {
    const doneTask = {
      id: 't1',
      status: 'DONE',
      archivedAt: null,
      userId: 'user-1',
      projectId: 'p1',
    }

    it('archives a done task by stamping archivedAt', async () => {
      prisma.task.findFirst.mockResolvedValue(doneTask)
      prisma.task.update.mockResolvedValue({ id: 't1', archivedAt: new Date() })

      await updateTask('user-1', 't1', { archived: true })

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ archivedAt: expect.any(Date) }),
        })
      )
    })

    it('rejects archiving a task that is not done', async () => {
      prisma.task.findFirst.mockResolvedValue({ ...doneTask, status: 'TODO' })

      await expect(updateTask('user-1', 't1', { archived: true })).rejects.toMatchObject({
        status: 400,
      })
      expect(prisma.task.update).not.toHaveBeenCalled()
    })

    it('reopening an archived task clears archivedAt automatically', async () => {
      prisma.task.findFirst.mockResolvedValue({
        ...doneTask,
        archivedAt: new Date('2026-12-01T00:00:00Z'),
      })
      prisma.task.update.mockResolvedValue({ id: 't1', status: 'IN_PROGRESS' })

      await updateTask('user-1', 't1', { status: 'IN_PROGRESS' })

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'IN_PROGRESS', archivedAt: null },
        })
      )
    })

    it('rejects an unknown status', async () => {
      prisma.task.findFirst.mockResolvedValue({ ...doneTask })

      await expect(updateTask('user-1', 't1', { status: 'DONEZO' })).rejects.toMatchObject({
        status: 400,
      })
    })

    it('promotes a sub-task back to the board by clearing parentId', async () => {
      prisma.task.findFirst.mockResolvedValue({ ...doneTask, parentId: 'parent-1' })
      prisma.task.update.mockResolvedValue({ id: 't1', parentId: null })

      await updateTask('user-1', 't1', { parentId: null })

      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { parentId: null } })
      )
    })

    it('rejects a task becoming its own parent', async () => {
      prisma.task.findFirst.mockResolvedValue(doneTask)

      await expect(updateTask('user-1', 't1', { parentId: 't1' })).rejects.toMatchObject({
        status: 400,
      })
    })

    it('rejects turning a task that already has sub-tasks into a sub-task', async () => {
      prisma.task.findFirst.mockResolvedValue(doneTask)
      prisma.task.count.mockResolvedValue(2)

      await expect(
        updateTask('user-1', 't1', { parentId: 'parent-2' })
      ).rejects.toMatchObject({ status: 400 })
      expect(prisma.task.update).not.toHaveBeenCalled()
    })
  })

  describe('moveTask', () => {
    const ownedTask = {
      id: 't1',
      status: 'TODO',
      projectId: 'p1',
      userId: 'user-1',
      archivedAt: null,
    }

    beforeEach(() => {
      prisma.task.findFirst.mockResolvedValue(ownedTask)
      prisma.task.update.mockImplementation(async ({ where, data }) => ({ id: where.id, ...data }))
    })

    it('drops between two cards using the midpoint', async () => {
      prisma.task.findMany.mockResolvedValue([
        { id: 'above', position: 1 },
        { id: 'below', position: 3 },
      ])

      const result = await moveTask('user-1', 't1', {
        status: 'IN_PROGRESS',
        beforeId: 'above',
        afterId: 'below',
      })

      expect(result).toEqual({ id: 't1', status: 'IN_PROGRESS', position: 2 })
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual({
        id: { in: ['above', 'below'] },
        projectId: 'p1',
        status: 'IN_PROGRESS',
      })
    })

    it('appends to the bottom when only the card above is given', async () => {
      prisma.task.findMany.mockResolvedValue([{ id: 'above', position: 5 }])

      const result = await moveTask('user-1', 't1', { status: 'DONE', beforeId: 'above' })

      expect(result.position).toBe(6)
      expect(result.status).toBe('DONE')
    })

    it('rejects an invalid target status', async () => {
      await expect(moveTask('user-1', 't1', { status: 'DONEZO' })).rejects.toMatchObject({
        status: 400,
      })
      expect(prisma.task.update).not.toHaveBeenCalled()
    })

    it('unarchives a task dragged out of Done', async () => {
      prisma.task.findFirst.mockResolvedValue({
        ...ownedTask,
        status: 'DONE',
        archivedAt: new Date('2026-12-01T00:00:00Z'),
      })

      const result = await moveTask('user-1', 't1', { status: 'TODO' })

      expect(result.archivedAt).toBeNull()
      expect(prisma.task.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'TODO', position: 0, archivedAt: null } })
      )
    })

    it('is forbidden for VIEWER', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'VIEWER' })

      await expect(moveTask('viewer-1', 't1', { status: 'DONE' })).rejects.toMatchObject({
        status: 403,
      })
    })
  })

  describe('listAssignees', () => {
    it('returns only active QA writers', async () => {
      prisma.user.findMany.mockResolvedValue([{ id: 'u2', name: 'Lead', email: 'l@x', role: 'LEAD' }])

      const result = await listAssignees()

      expect(result).toHaveLength(1)
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        where: { isActive: true, role: { in: ['ADMIN', 'LEAD', 'USER'] } },
        select: { id: true, name: true, email: true, role: true },
        orderBy: { name: 'asc' },
      })
    })
  })

  describe('listMyTasks', () => {
    it('returns active tasks assigned to the user in their own projects', async () => {
      prisma.task.findMany.mockResolvedValue([{ id: 't1' }])
      prisma.task.count.mockResolvedValue(1)
      prisma.task.groupBy.mockResolvedValue([{ status: 'IN_PROGRESS', _count: { _all: 1 } }])

      const result = await listMyTasks('user-1', {})

      expect(result.tasks).toHaveLength(1)
      expect(result.total).toBe(1)
      expect(result.counts.IN_PROGRESS).toBe(1)
      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual({
        project: { userId: 'user-1' },
        assigneeId: 'user-1',
        archivedAt: null,
      })
    })

    it('includes tasks the user created when scope=all', async () => {
      prisma.task.findMany.mockResolvedValue([{ id: 't2' }])
      prisma.task.count.mockResolvedValue(1)
      prisma.task.groupBy.mockResolvedValue([])

      await listMyTasks('user-1', { scope: 'all' })

      expect(prisma.task.findMany.mock.calls[0][0].where).toEqual({
        project: { userId: 'user-1' },
        archivedAt: null,
        OR: [{ assigneeId: 'user-1' }, { userId: 'user-1' }],
      })
    })
  })
})


