import {
  listIssues,
  updateIssue,
  createIssueFromExecution,
  createManualIssue,
  moveIssue,
  listAssignees,
  archiveClosedIssues,
} from '../issueService.js'
import { prisma } from '../../lib/prisma.js'

jest.mock('../../lib/prisma.js')

describe('issueService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.user.findUnique.mockResolvedValue({ role: 'USER' })
  })

  describe('createIssueFromExecution', () => {
    it('creates issue when execution failed', async () => {
      prisma.execution.findUnique.mockResolvedValue({
        id: 'exec-1',
        userId: 'user-1',
        status: 'FAILED',
        errorMessage: 'Selector not found',
        scenario: { name: 'Login Test' },
        stepResults: [{ testStep: { stepNumber: 3 } }]
      })
      prisma.issue.findFirst.mockResolvedValue(null)
      prisma.issue.create.mockResolvedValue({ id: 'issue-1', title: 'Test failed: Login Test' })

      const result = await createIssueFromExecution('exec-1')

      expect(result.id).toBe('issue-1')
      expect(prisma.issue.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'OPEN',
            severity: 'HIGH',
            stepNumber: 3,
            executionId: 'exec-1'
          })
        })
      )
    })

    it('returns null for passed execution', async () => {
      prisma.execution.findUnique.mockResolvedValue({
        id: 'exec-1',
        userId: 'user-1',
        status: 'PASSED',
        scenario: { name: 'Login Test' },
        stepResults: []
      })

      const result = await createIssueFromExecution('exec-1')
      expect(result).toBeNull()
      expect(prisma.issue.create).not.toHaveBeenCalled()
    })

    it('returns existing open issue without duplicating', async () => {
      prisma.execution.findUnique.mockResolvedValue({
        id: 'exec-1',
        userId: 'user-1',
        status: 'FAILED',
        scenario: { name: 'Login Test' },
        stepResults: []
      })
      prisma.issue.findFirst.mockResolvedValue({ id: 'existing-issue' })

      const result = await createIssueFromExecution('exec-1')
      expect(result.id).toBe('existing-issue')
      expect(prisma.issue.create).not.toHaveBeenCalled()
    })

    it('treats a Resolved bug as still active so the execution is not duplicated', async () => {
      prisma.execution.findUnique.mockResolvedValue({
        id: 'exec-1',
        userId: 'user-1',
        status: 'FAILED',
        scenario: { name: 'Login Test' },
        stepResults: []
      })
      prisma.issue.findFirst.mockResolvedValue({ id: 'resolved-issue', status: 'RESOLVED' })

      const result = await createIssueFromExecution('exec-1')

      expect(result.id).toBe('resolved-issue')
      expect(prisma.issue.findFirst).toHaveBeenCalledWith({
        where: { executionId: 'exec-1', status: { in: ['OPEN', 'IN_PROGRESS', 'RESOLVED'] } },
      })
      expect(prisma.issue.create).not.toHaveBeenCalled()
    })

    it('skips auto bug for VIEWER owner', async () => {
      prisma.execution.findUnique.mockResolvedValue({
        id: 'exec-1',
        userId: 'viewer-1',
        status: 'FAILED',
        scenario: { name: 'Login Test' },
        stepResults: [],
      })
      prisma.user.findUnique.mockResolvedValue({ role: 'VIEWER' })

      const result = await createIssueFromExecution('exec-1')
      expect(result).toBeNull()
      expect(prisma.issue.create).not.toHaveBeenCalled()
    })
  })

  describe('listIssues', () => {
    it('returns paginated issues for user', async () => {
      prisma.issue.findMany.mockResolvedValue([{ id: 'issue-1' }])
      prisma.issue.count.mockResolvedValue(1)

      const result = await listIssues('user-1', { status: 'OPEN', limit: 10, offset: 0 })

      expect(result.issues).toHaveLength(1)
      expect(result.total).toBe(1)
      expect(prisma.issue.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                OR: [
                  { userId: 'user-1' },
                  { execution: { userId: 'user-1' } },
                  { scenario: { userId: 'user-1' } },
                ],
              },
              { status: 'OPEN' },
              // Archived bugs stay hidden unless the caller opts in.
              { archivedAt: null },
            ],
          },
        })
      )
    })

    it('hides archived bugs by default and reports the archive counter', async () => {
      prisma.issue.findMany.mockResolvedValue([])
      prisma.issue.count.mockResolvedValueOnce(0).mockResolvedValueOnce(7)

      const result = await listIssues('user-1', {})

      expect(result.issues).toEqual([])
      expect(result.total).toBe(0)
      expect(result.archivedCount).toBe(7)
      const args = prisma.issue.findMany.mock.calls[0][0]
      expect(args.where.AND).toContainEqual({ archivedAt: null })
      // The archive counter ignores the archived filter so "Arsip (N)" stays accurate.
      expect(prisma.issue.count.mock.calls[1][0].where.AND).toContainEqual({
        archivedAt: { not: null },
      })
    })

    it('lists only archived bugs when archived=archived', async () => {
      prisma.issue.findMany.mockResolvedValue([{ id: 'issue-archived' }])
      prisma.issue.count.mockResolvedValue(1)

      const result = await listIssues('user-1', { archived: 'archived' })

      expect(result.issues).toHaveLength(1)
      const args = prisma.issue.findMany.mock.calls[0][0]
      expect(args.where.AND).toContainEqual({ archivedAt: { not: null } })
      expect(args.where.AND).not.toContainEqual({ archivedAt: null })
      expect(prisma.issue.groupBy.mock.calls[0][0].where.AND).toContainEqual({
        archivedAt: { not: null },
      })
    })

    it('includes active + archived bugs when archived=all', async () => {
      prisma.issue.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }])
      prisma.issue.count.mockResolvedValue(2)

      await listIssues('user-1', { archived: 'all' })

      const args = prisma.issue.findMany.mock.calls[0][0]
      expect(args.where.AND).not.toContainEqual({ archivedAt: null })
      expect(args.where.AND).not.toContainEqual({ archivedAt: { not: null } })
    })
  })

  describe('listIssues board filters', () => {
    it('applies severity, assignee, tag, search filters and returns per-status counts', async () => {
      prisma.issue.findMany.mockResolvedValue([{ id: 'issue-1', status: 'OPEN' }])
      prisma.issue.count.mockResolvedValue(1)
      prisma.issue.groupBy.mockResolvedValue([
        { status: 'OPEN', _count: { _all: 4 } },
        { status: 'IN_PROGRESS', _count: { _all: 2 } },
        { status: 'RESOLVED', _count: { _all: 1 } },
      ])

      const result = await listIssues('user-1', {
        severity: 'high',
        assigneeId: 'user-2',
        tag: 'checkout',
        q: '  tombol  ',
        sort: 'board',
      })

      expect(result.counts).toEqual({ OPEN: 4, IN_PROGRESS: 2, RESOLVED: 1, CLOSED: 0 })
      const args = prisma.issue.findMany.mock.calls[0][0]
      expect(args.orderBy).toEqual([{ position: 'asc' }, { createdAt: 'desc' }])
      expect(args.where.AND).toEqual(
        expect.arrayContaining([
          { severity: 'HIGH' },
          { assigneeId: 'user-2' },
          { tags: { has: 'checkout' } },
          {
            OR: [
              { title: { contains: 'tombol', mode: 'insensitive' } },
              { description: { contains: 'tombol', mode: 'insensitive' } },
            ],
          },
        ])
      )
      // Column counts ignore the status filter so every header stays accurate.
      expect(prisma.issue.groupBy.mock.calls[0][0].where.AND).not.toContainEqual({
        status: 'OPEN',
      })
    })
  })

  describe('updateIssue', () => {
    it('updates issue status', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        execution: { userId: 'user-1', status: 'FAILED', scenario: { id: 's1', name: 'T', url: 'http://x' }, stepResults: [] }
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', status: 'CLOSED' })

      const result = await updateIssue('user-1', 'issue-1', { status: 'CLOSED' })
      expect(result.status).toBe('CLOSED')
    })

    it('rejects an unknown status', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })

      await expect(updateIssue('user-1', 'issue-1', { status: 'DONE' })).rejects.toMatchObject({
        status: 400,
      })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('trims the inline-edited title and collapses inner whitespace', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1' })

      await updateIssue('user-1', 'issue-1', {
        title: '  Tombol   bayar\nmati  ',
        description: '  Gagal setelah klik Bayar  ',
      })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { title: 'Tombol bayar mati', description: 'Gagal setelah klik Bayar' },
        })
      )
    })

    it('stores a blank description as null', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1' })

      await updateIssue('user-1', 'issue-1', { description: '   ' })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { description: null } })
      )
    })

    it('rejects an empty or whitespace-only title', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })

      await expect(updateIssue('user-1', 'issue-1', { title: '   ' })).rejects.toMatchObject({
        status: 400,
      })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('rejects a title longer than 200 characters', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })

      await expect(
        updateIssue('user-1', 'issue-1', { title: 'a'.repeat(201) })
      ).rejects.toMatchObject({ status: 400 })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('rejects a description longer than 5000 characters', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })

      await expect(
        updateIssue('user-1', 'issue-1', { description: 'a'.repeat(5001) })
      ).rejects.toMatchObject({ status: 400 })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('normalizes tags and stores the assignee', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })
      prisma.user.findUnique.mockResolvedValue({ role: 'LEAD', id: 'lead-1', isActive: true })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1' })

      await updateIssue('user-1', 'issue-1', {
        assigneeId: 'lead-1',
        tags: [' Checkout ', 'checkout', '', 'UI', 'a', 'b', 'c', 'd', 'e'],
      })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            assigneeId: 'lead-1',
            tags: ['Checkout', 'UI', 'a', 'b', 'c'],
          }),
        })
      )
    })

    it('rejects a VIEWER as assignee', async () => {
      let userCalls = 0
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })
      prisma.user.findUnique.mockImplementation(async () => {
        userCalls += 1
        // 1st call = acting user role check, 2nd call = assignee lookup
        return userCalls === 1
          ? { role: 'USER' }
          : { role: 'VIEWER', id: 'viewer-1', isActive: true }
      })

      await expect(
        updateIssue('user-1', 'issue-1', { assigneeId: 'viewer-1' })
      ).rejects.toMatchObject({ status: 400 })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('clears assignee with null without looking the user up', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', userId: 'user-1' })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', assigneeId: null })

      await updateIssue('user-1', 'issue-1', { assigneeId: null })

      expect(prisma.user.findUnique).toHaveBeenCalledTimes(1)
      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { assigneeId: null } })
      )
    })

    it('archives a closed bug by stamping archivedAt', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'CLOSED',
        archivedAt: null,
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', archivedAt: new Date() })

      await updateIssue('user-1', 'issue-1', { archived: true })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ archivedAt: expect.any(Date) }),
        })
      )
    })

    it('keeps the original archivedAt when archiving twice', async () => {
      const archivedAt = new Date('2026-12-01T00:00:00Z')
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'CLOSED',
        archivedAt,
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', archivedAt })

      await updateIssue('user-1', 'issue-1', { archived: true })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { archivedAt } })
      )
    })

    it('rejects archiving a bug that is not closed yet', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'OPEN',
        archivedAt: null,
      })

      await expect(
        updateIssue('user-1', 'issue-1', { archived: true })
      ).rejects.toMatchObject({ status: 400 })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('allows closing and archiving in the same request', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'IN_PROGRESS',
        archivedAt: null,
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', status: 'CLOSED' })

      await updateIssue('user-1', 'issue-1', { status: 'CLOSED', archived: true })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'CLOSED',
            archivedAt: expect.any(Date),
          }),
        })
      )
    })

    it('unarchives with archived=false', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'CLOSED',
        archivedAt: new Date('2026-12-01T00:00:00Z'),
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', archivedAt: null })

      await updateIssue('user-1', 'issue-1', { archived: false })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { archivedAt: null } })
      )
    })

    it('reopening an archived bug clears archivedAt automatically', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'CLOSED',
        archivedAt: new Date('2026-12-01T00:00:00Z'),
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', status: 'OPEN' })

      await updateIssue('user-1', 'issue-1', { status: 'OPEN' })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'OPEN', archivedAt: null },
        })
      )
    })

    it('reopening a Resolved bug drops the developer fix report', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'RESOLVED',
        archivedAt: null,
        resolvedByName: 'Budi Santoso',
        resolvedNote: 'Fixed in fix/checkout-timeout',
        resolvedAt: new Date('2026-12-06T00:00:00Z'),
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', status: 'IN_PROGRESS' })

      await updateIssue('user-1', 'issue-1', { status: 'IN_PROGRESS' })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            status: 'IN_PROGRESS',
            resolvedByName: null,
            resolvedNote: null,
            resolvedAt: null,
          },
        })
      )
    })

    it('keeps the fix report while the bug stays Resolved or is closed', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        userId: 'user-1',
        status: 'RESOLVED',
        archivedAt: null,
        resolvedByName: 'Budi Santoso',
        resolvedNote: 'Fixed',
        resolvedAt: new Date('2026-12-06T00:00:00Z'),
      })
      prisma.issue.update.mockResolvedValue({ id: 'issue-1', status: 'CLOSED' })

      await updateIssue('user-1', 'issue-1', { status: 'CLOSED' })

      const data = prisma.issue.update.mock.calls[0][0].data
      expect(data).toEqual({ status: 'CLOSED' })
    })
  })

  describe('archiveClosedIssues', () => {
    it('bulk archives every closed bug in the user scope', async () => {
      prisma.issue.updateMany.mockResolvedValue({ count: 3 })

      const result = await archiveClosedIssues('user-1')

      expect(result).toEqual({ archived: 3 })
      expect(prisma.issue.updateMany).toHaveBeenCalledWith({
        where: {
          AND: [
            {
              OR: [
                { userId: 'user-1' },
                { execution: { userId: 'user-1' } },
                { scenario: { userId: 'user-1' } },
              ],
            },
            { status: 'CLOSED', archivedAt: null },
          ],
        },
        data: { archivedAt: expect.any(Date) },
      })
    })

    it('is forbidden for VIEWER', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'VIEWER' })

      await expect(archiveClosedIssues('viewer-1')).rejects.toMatchObject({ status: 403 })
      expect(prisma.issue.updateMany).not.toHaveBeenCalled()
    })
  })

  describe('createManualIssue', () => {
    beforeEach(() => {
      prisma.issue.aggregate.mockResolvedValue({ _min: { position: null } })
    })

    it('accepts board status, tags and assignee, and lands on top of the column', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'LEAD', id: 'lead-1', isActive: true })
      prisma.issue.aggregate.mockResolvedValue({ _min: { position: -2 } })
      prisma.issue.create.mockResolvedValue({ id: 'issue-9', status: 'IN_PROGRESS' })

      await createManualIssue('user-1', {
        title: 'Tombol bayar tidak responsif',
        status: 'in_progress',
        severity: 'critical',
        assigneeId: 'lead-1',
        tags: ['mobile', 'checkout'],
      })

      const data = prisma.issue.create.mock.calls[0][0].data
      expect(data).toEqual(
        expect.objectContaining({
          status: 'IN_PROGRESS',
          severity: 'CRITICAL',
          position: -3,
          assigneeId: 'lead-1',
          tags: ['mobile', 'checkout'],
          source: 'MANUAL',
        })
      )
      expect(prisma.issue.aggregate).toHaveBeenCalledWith({
        where: { status: 'IN_PROGRESS' },
        _min: { position: true },
      })
    })

    it('falls back to OPEN/MEDIUM for unknown values', async () => {
      prisma.issue.create.mockResolvedValue({ id: 'issue-10' })

      await createManualIssue('user-1', { title: 'Bug', status: 'DONE', severity: 'urgent' })

      expect(prisma.issue.create.mock.calls[0][0].data).toEqual(
        expect.objectContaining({ status: 'OPEN', severity: 'MEDIUM', position: 0 })
      )
    })
  })

  describe('moveIssue', () => {
    const ownedIssue = {
      id: 'issue-1',
      status: 'OPEN',
      userId: 'user-1',
      execution: null,
      scenario: null,
    }

    beforeEach(() => {
      prisma.issue.findUnique.mockResolvedValue(ownedIssue)
      prisma.issue.update.mockImplementation(async ({ where, data }) => ({ id: where.id, ...data }))
    })

    it('drops between two cards using the midpoint', async () => {
      prisma.issue.findMany.mockResolvedValue([
        { id: 'above', position: 1 },
        { id: 'below', position: 3 },
      ])

      const result = await moveIssue('user-1', 'issue-1', {
        status: 'IN_PROGRESS',
        beforeId: 'above',
        afterId: 'below',
      })

      expect(result).toEqual({ id: 'issue-1', status: 'IN_PROGRESS', position: 2 })
      expect(prisma.issue.findMany.mock.calls[0][0].where).toEqual({
        id: { in: ['above', 'below'] },
        status: 'IN_PROGRESS',
      })
    })

    it('appends to the bottom when only the card above is given', async () => {
      prisma.issue.findMany.mockResolvedValue([{ id: 'above', position: 5 }])

      const result = await moveIssue('user-1', 'issue-1', { status: 'CLOSED', beforeId: 'above' })
      expect(result.position).toBe(6)
      expect(result.status).toBe('CLOSED')
    })

    it('prepends to the top when only the card below is given', async () => {
      prisma.issue.findMany.mockResolvedValue([{ id: 'below', position: -4 }])

      const result = await moveIssue('user-1', 'issue-1', { status: 'OPEN', afterId: 'below' })
      expect(result.position).toBe(-5)
    })

    it('uses position 0 for an empty column', async () => {
      const result = await moveIssue('user-1', 'issue-1', { status: 'CLOSED' })
      expect(result.position).toBe(0)
      expect(prisma.issue.findMany).not.toHaveBeenCalled()
    })

    it('ignores anchors that are no longer in the target column', async () => {
      prisma.issue.findMany.mockResolvedValue([])

      const result = await moveIssue('user-1', 'issue-1', {
        status: 'IN_PROGRESS',
        beforeId: 'gone',
        afterId: 'gone-too',
      })
      expect(result.position).toBe(0)
    })

    it('rebalances the column when neighbour positions collide', async () => {
      prisma.issue.findMany
        // neighbour lookup
        .mockResolvedValueOnce([
          { id: 'above', position: 1 },
          { id: 'below', position: 1.0000001 },
        ])
        // rebalanceColumn listing
        .mockResolvedValueOnce([
          { id: 'above', position: 1 },
          { id: 'below', position: 1.0000001 },
          { id: 'other', position: 2 },
        ])
        // refreshed neighbours after rebalance
        .mockResolvedValueOnce([
          { id: 'above', position: 0 },
          { id: 'below', position: 1 },
        ])

      const result = await moveIssue('user-1', 'issue-1', {
        status: 'OPEN',
        beforeId: 'above',
        afterId: 'below',
      })

      expect(result.position).toBe(0.5)
      expect(prisma.issue.update).toHaveBeenCalledWith({
        where: { id: 'other' },
        data: { position: 2 },
      })
    })

    it('rejects an invalid target status', async () => {
      await expect(moveIssue('user-1', 'issue-1', { status: 'DONE' })).rejects.toMatchObject({
        status: 400,
      })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('unarchives a bug dragged out of Closed', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        ...ownedIssue,
        status: 'CLOSED',
        archivedAt: new Date('2026-12-01T00:00:00Z'),
      })

      const result = await moveIssue('user-1', 'issue-1', { status: 'OPEN' })

      expect(result.status).toBe('OPEN')
      expect(result.archivedAt).toBeNull()
      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'OPEN', position: 0, archivedAt: null },
        })
      )
    })

    it('keeps an archived bug archived while it stays in Closed', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        ...ownedIssue,
        status: 'CLOSED',
        archivedAt: new Date('2026-12-01T00:00:00Z'),
      })

      const result = await moveIssue('user-1', 'issue-1', { status: 'CLOSED' })

      expect(result.archivedAt).toBeUndefined()
    })

    it('clears the developer fix report when a Resolved bug is dragged back', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        ...ownedIssue,
        status: 'RESOLVED',
        resolvedByName: 'Budi Santoso',
        resolvedNote: 'Fixed in fix/checkout-timeout',
        resolvedAt: new Date('2026-12-06T00:00:00Z'),
      })

      const result = await moveIssue('user-1', 'issue-1', { status: 'OPEN' })

      expect(result.status).toBe('OPEN')
      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: {
            status: 'OPEN',
            position: 0,
            resolvedByName: null,
            resolvedNote: null,
            resolvedAt: null,
          },
        })
      )
    })

    it('keeps the developer fix report when a Resolved bug is dragged to Closed', async () => {
      prisma.issue.findUnique.mockResolvedValue({
        ...ownedIssue,
        status: 'RESOLVED',
        resolvedByName: 'Budi Santoso',
        resolvedNote: 'Fixed',
        resolvedAt: new Date('2026-12-06T00:00:00Z'),
      })

      await moveIssue('user-1', 'issue-1', { status: 'CLOSED' })

      expect(prisma.issue.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'CLOSED', position: 0 } })
      )
    })

    it('is forbidden for VIEWER', async () => {
      prisma.user.findUnique.mockResolvedValue({ role: 'VIEWER' })

      await expect(moveIssue('viewer-1', 'issue-1', { status: 'CLOSED' })).rejects.toMatchObject({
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
})

describe('issueService — sync linked project tasks on close', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.user.findUnique.mockResolvedValue({ role: 'USER' })
  })

  it('moves linked tasks to DONE when a bug is closed via update', async () => {
    prisma.issue.findUnique.mockResolvedValue({
      id: 'issue-1',
      userId: 'user-1',
      status: 'OPEN',
      archivedAt: null,
    })
    prisma.issue.update.mockResolvedValue({ id: 'issue-1', status: 'CLOSED' })
    prisma.task.updateMany.mockResolvedValue({ count: 2 })

    await updateIssue('user-1', 'issue-1', { status: 'CLOSED' })

    expect(prisma.task.updateMany).toHaveBeenCalledWith({
      where: { issueId: 'issue-1', status: { not: 'DONE' } },
      data: { status: 'DONE' },
    })
  })

  it('skips the sync when the bug was already closed', async () => {
    prisma.issue.findUnique.mockResolvedValue({
      id: 'issue-1',
      userId: 'user-1',
      status: 'CLOSED',
      archivedAt: null,
    })
    prisma.issue.update.mockResolvedValue({ id: 'issue-1', status: 'CLOSED' })

    await updateIssue('user-1', 'issue-1', { archived: true })

    expect(prisma.task.updateMany).not.toHaveBeenCalled()
  })

  it('moves linked tasks to DONE when a bug is dragged to Closed', async () => {
    prisma.issue.findUnique.mockResolvedValue({
      id: 'issue-1',
      status: 'OPEN',
      userId: 'user-1',
      execution: null,
      scenario: null,
      archivedAt: null,
    })
    prisma.issue.update.mockImplementation(async ({ where, data }) => ({ id: where.id, ...data }))

    const result = await moveIssue('user-1', 'issue-1', { status: 'CLOSED' })

    expect(result.status).toBe('CLOSED')
    expect(prisma.task.updateMany).toHaveBeenCalledWith({
      where: { issueId: 'issue-1', status: { not: 'DONE' } },
      data: { status: 'DONE' },
    })
  })
})
