import { getPublicSharedIssue, markPublicIssueResolved } from '../issueShareService.js'
import { prisma } from '../../lib/prisma.js'

jest.mock('../../lib/prisma.js')

// Token shape only needs the `tsnbug_` prefix — the service hashes whatever it receives.
const TOKEN = 'tsnbug_' + 'a'.repeat(64)

const activeShare = (overrides = {}) => ({
  id: 'bug-share-1',
  issueId: 'issue-1',
  revokedAt: null,
  expiresAt: new Date(Date.now() + 7 * 86400000),
  ...overrides,
})

describe('issueShareService — public developer view', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.issueShareLink.update.mockResolvedValue({ id: 'bug-share-1' })
  })

  describe('getPublicSharedIssue', () => {
    it('exposes the resolution metadata on the public DTO', async () => {
      const resolvedAt = new Date('2026-12-06T10:00:00Z')
      prisma.issueShareLink.findUnique.mockResolvedValue(activeShare())
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        title: 'Checkout timeout',
        description: 'Gagal setelah klik Bayar',
        status: 'RESOLVED',
        severity: 'HIGH',
        stepNumber: 2,
        source: 'AUTO',
        createdAt: new Date('2026-12-01T00:00:00Z'),
        resolvedByName: 'Budi Santoso',
        resolvedNote: 'Fixed in fix/checkout-timeout',
        resolvedAt,
        userId: 'user-1',
        attachments: [],
        scenario: { name: 'Checkout', url: 'https://secret.internal/app' },
        execution: null,
      })

      const result = await getPublicSharedIssue(TOKEN)

      expect(result.issue.status).toBe('RESOLVED')
      expect(result.issue.resolvedByName).toBe('Budi Santoso')
      expect(result.issue.resolvedNote).toBe('Fixed in fix/checkout-timeout')
      expect(result.issue.resolvedAt).toEqual(resolvedAt)
      // Owner/QA internals never leak to the public page
      expect(result.issue.userId).toBeUndefined()
    })

    it('rejects an unknown token prefix without hitting the database', async () => {
      await expect(getPublicSharedIssue('not-a-token')).rejects.toMatchObject({ status: 404 })
      expect(prisma.issueShareLink.findUnique).not.toHaveBeenCalled()
    })

    it('rejects a revoked share link', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(
        activeShare({ revokedAt: new Date('2026-12-05T00:00:00Z') })
      )

      await expect(getPublicSharedIssue(TOKEN)).rejects.toMatchObject({ status: 404 })
    })

    it('reports an expired share link as 410', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(
        activeShare({ expiresAt: new Date(Date.now() - 86400000) })
      )

      await expect(getPublicSharedIssue(TOKEN)).rejects.toMatchObject({ status: 410 })
    })
  })

  describe('markPublicIssueResolved', () => {
    it('moves the bug to RESOLVED and records the developer report', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(activeShare())
      prisma.issue.aggregate.mockResolvedValue({ _min: { position: null } })
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        status: 'OPEN',
        resolvedAt: null,
        resolvedByName: null,
        resolvedNote: null,
      })

      const result = await markPublicIssueResolved(TOKEN, {
        developerName: '  Budi   Santoso ',
        resolutionNote: '  Fixed in fix/checkout-timeout  ',
      })

      expect(result.issue).toEqual(
        expect.objectContaining({
          id: 'issue-1',
          status: 'RESOLVED',
          resolvedByName: 'Budi Santoso',
          resolvedNote: 'Fixed in fix/checkout-timeout',
          resolvedAt: expect.any(Date),
        })
      )
      const data = prisma.issue.update.mock.calls[0][0].data
      expect(data).toEqual(
        expect.objectContaining({
          status: 'RESOLVED',
          resolvedByName: 'Budi Santoso',
          resolvedNote: 'Fixed in fix/checkout-timeout',
          position: 0,
        })
      )
      expect(prisma.issue.aggregate).toHaveBeenCalledWith({
        where: { status: 'RESOLVED' },
        _min: { position: true },
      })
      expect(prisma.issueShareLink.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'bug-share-1' },
          data: { lastAccessedAt: expect.any(Date) },
        })
      )
    })

    it('whitelists the body — title, description and status from the caller are ignored', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(activeShare())
      prisma.issue.aggregate.mockResolvedValue({ _min: { position: null } })
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        status: 'OPEN',
        resolvedAt: null,
        resolvedByName: null,
        resolvedNote: null,
      })

      await markPublicIssueResolved(TOKEN, {
        developerName: 'Budi',
        title: 'HACKED',
        description: 'HACKED',
        status: 'CLOSED',
        severity: 'LOW',
      })

      const data = prisma.issue.update.mock.calls[0][0].data
      expect(data.status).toBe('RESOLVED')
      expect(data.title).toBeUndefined()
      expect(data.description).toBeUndefined()
      expect(data.severity).toBeUndefined()
      expect(data.resolvedNote).toBeNull()
    })

    it('rejects a missing or too-short developer name', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(activeShare())

      await expect(
        markPublicIssueResolved(TOKEN, { developerName: 'A' })
      ).rejects.toMatchObject({ status: 400 })
      await expect(markPublicIssueResolved(TOKEN, {})).rejects.toMatchObject({ status: 400 })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('rejects a resolution note longer than 1000 characters', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(activeShare())

      await expect(
        markPublicIssueResolved(TOKEN, { developerName: 'Budi', resolutionNote: 'a'.repeat(1001) })
      ).rejects.toMatchObject({ status: 400 })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('refuses to resolve a bug that QA already closed', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(activeShare())
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        status: 'CLOSED',
        resolvedAt: null,
        resolvedByName: null,
        resolvedNote: null,
      })

      await expect(
        markPublicIssueResolved(TOKEN, { developerName: 'Budi' })
      ).rejects.toMatchObject({ status: 409 })
      expect(prisma.issue.update).not.toHaveBeenCalled()
    })

    it('is idempotent — re-resolving keeps the first resolvedAt and board position', async () => {
      const firstResolvedAt = new Date('2026-12-06T10:00:00Z')
      prisma.issueShareLink.findUnique.mockResolvedValue(activeShare())
      prisma.issue.findUnique.mockResolvedValue({
        id: 'issue-1',
        status: 'RESOLVED',
        resolvedAt: firstResolvedAt,
        resolvedByName: 'Budi Santoso',
        resolvedNote: 'old note',
      })

      const result = await markPublicIssueResolved(TOKEN, {
        developerName: 'Budi Santoso',
        resolutionNote: 'updated note',
      })

      const data = prisma.issue.update.mock.calls[0][0].data
      expect(data.resolvedAt).toBe(firstResolvedAt)
      expect(data.resolvedNote).toBe('updated note')
      expect(data.position).toBeUndefined()
      expect(prisma.issue.aggregate).not.toHaveBeenCalled()
      expect(result.issue.resolvedAt).toBe(firstResolvedAt)
    })

    it('propagates expired (410) and revoked (404) share links', async () => {
      prisma.issueShareLink.findUnique.mockResolvedValue(
        activeShare({ expiresAt: new Date(Date.now() - 86400000) })
      )
      await expect(
        markPublicIssueResolved(TOKEN, { developerName: 'Budi' })
      ).rejects.toMatchObject({ status: 410 })

      prisma.issueShareLink.findUnique.mockResolvedValue(
        activeShare({ revokedAt: new Date('2026-12-05T00:00:00Z') })
      )
      await expect(
        markPublicIssueResolved(TOKEN, { developerName: 'Budi' })
      ).rejects.toMatchObject({ status: 404 })

      expect(prisma.issue.update).not.toHaveBeenCalled()
    })
  })
})
