jest.mock('../../lib/prisma.js', () => ({
  prisma: {
    scenario: { findMany: jest.fn(), count: jest.fn() },
    issue: { findMany: jest.fn(), count: jest.fn() },
    testRun: { findMany: jest.fn(), count: jest.fn() },
    scenarioFolder: { findMany: jest.fn(), count: jest.fn() },
    testChain: { findMany: jest.fn(), count: jest.fn() },
    testEnvironment: { findMany: jest.fn(), count: jest.fn() },
    testSchedule: { findMany: jest.fn(), count: jest.fn() },
    user: { findMany: jest.fn(), count: jest.fn() },
  },
}))

import { prisma } from '../../lib/prisma.js'
import {
  searchScenarios,
  getScenariosByDate,
  getRecentScenarios,
  getMostExecutedScenarios,
  filterScenarios,
  globalSearch,
  GLOBAL_SEARCH_GROUP_KEYS,
  GLOBAL_SEARCH_MAX_LIMIT
} from '../searchService.js'

describe('SearchService', () => {
  const userId = 'user-1'

  describe('searchScenarios', () => {
    it('should search scenarios with default options', async () => {
      const mockScenarios = [
        { id: '1', name: 'Login Test', description: 'desc', url: 'http://test.com', steps: 3, createdAt: new Date(), updatedAt: new Date(), _count: { executions: 2 } }
      ]
      prisma.scenario.findMany.mockResolvedValue(mockScenarios)
      prisma.scenario.count.mockResolvedValue(1)

      const result = await searchScenarios(userId)

      expect(result.scenarios).toHaveLength(1)
      expect(result.scenarios[0].executionCount).toBe(2)
      expect(result.total).toBe(1)
      expect(result.hasMore).toBe(false)
    })

    it('should search with query text', async () => {
      prisma.scenario.findMany.mockResolvedValue([])
      prisma.scenario.count.mockResolvedValue(0)

      const result = await searchScenarios(userId, { query: 'login' })

      expect(prisma.scenario.findMany).toHaveBeenCalled()
      expect(result.scenarios).toHaveLength(0)
      expect(result.total).toBe(0)
    })

    it('should search with date range', async () => {
      prisma.scenario.findMany.mockResolvedValue([])
      prisma.scenario.count.mockResolvedValue(0)

      const result = await searchScenarios(userId, {
        startDate: '2026-01-01',
        endDate: '2026-12-31'
      })

      expect(result.scenarios).toHaveLength(0)
    })

    it('should handle hasMore correctly', async () => {
      prisma.scenario.findMany.mockResolvedValue([
        { id: '1', name: 'Test', _count: { executions: 0 } }
      ])
      prisma.scenario.count.mockResolvedValue(50)

      const result = await searchScenarios(userId, { skip: 0, take: 20 })

      expect(result.hasMore).toBe(true)
    })

    it('returns board fields and the latest execution as lastResult', async () => {
      const latest = {
        id: 'exec-1',
        status: 'FAILED',
        totalSteps: 3,
        passedSteps: 2,
        failedSteps: 1,
      }
      prisma.scenario.findMany.mockResolvedValue([
        {
          id: '1',
          scenarioCode: 'DEMO-00001',
          name: 'Login Test',
          priority: 'HIGH',
          caseType: 'Regression',
          polarity: 'POSITIVE',
          userId: 'user-1',
          ownerId: 'user-1',
          executions: [latest],
          _count: { executions: 4, testSteps: 5 },
        },
      ])
      prisma.scenario.count.mockResolvedValue(1)

      const result = await searchScenarios(userId, { query: 'login' })

      const [item] = result.scenarios
      expect(item.priority).toBe('HIGH')
      expect(item.caseType).toBe('Regression')
      expect(item.scenarioCode).toBe('DEMO-00001')
      expect(item.lastResult).toEqual(latest)
      expect(item.steps).toBe(5)
      expect(item.executionCount).toBe(4)

      const select = prisma.scenario.findMany.mock.calls[0][0].select
      expect(select.priority).toBe(true)
      expect(select.caseType).toBe(true)
      expect(select.scenarioCode).toBe(true)
      expect(select.userId).toBe(true)
    })

    it('should throw error on failure', async () => {
      prisma.scenario.findMany.mockRejectedValue(new Error('DB error'))

      await expect(searchScenarios(userId)).rejects.toThrow('Search failed')
    })
  })

  describe('getScenariosByDate', () => {
    it('should return scenarios grouped by date', async () => {
      const date = new Date('2026-03-15')
      prisma.scenario.findMany.mockResolvedValue([
        { id: '1', name: 'Test 1', createdAt: date },
        { id: '2', name: 'Test 2', createdAt: date }
      ])

      const result = await getScenariosByDate(userId)

      expect(typeof result).toBe('object')
      const keys = Object.keys(result)
      expect(keys.length).toBeGreaterThan(0)
      expect(result[keys[0]]).toHaveLength(2)
    })

    it('should throw error on failure', async () => {
      prisma.scenario.findMany.mockRejectedValue(new Error('DB error'))

      await expect(getScenariosByDate(userId)).rejects.toThrow('Failed to get scenarios by date')
    })
  })

  describe('getRecentScenarios', () => {
    it('should return recent scenarios with default limit', async () => {
      const mockScenarios = [
        {
          id: '1',
          name: 'Recent',
          url: 'http://test.com',
          steps: 2,
          updatedAt: new Date(),
          _count: { testSteps: 2 }
        }
      ]
      prisma.scenario.findMany.mockResolvedValue(mockScenarios)

      const result = await getRecentScenarios(userId)

      expect(result).toEqual(mockScenarios)
      expect(prisma.scenario.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 5 })
      )
    })

    it('should accept custom limit', async () => {
      prisma.scenario.findMany.mockResolvedValue([])

      await getRecentScenarios(userId, 10)

      expect(prisma.scenario.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 10 })
      )
    })

    it('should throw error on failure', async () => {
      prisma.scenario.findMany.mockRejectedValue(new Error('DB error'))

      await expect(getRecentScenarios(userId)).rejects.toThrow('Failed to get recent scenarios')
    })
  })

  describe('getMostExecutedScenarios', () => {
    it('should return most executed scenarios', async () => {
      prisma.scenario.findMany.mockResolvedValue([
        {
          id: '1', name: 'Popular', url: 'http://test.com', steps: 5,
          executions: [
            { status: 'PASSED' },
            { status: 'FAILED' },
            { status: 'PASSED' }
          ]
        }
      ])

      const result = await getMostExecutedScenarios(userId)

      expect(result).toHaveLength(1)
      expect(result[0].executionCount).toBe(3)
      expect(result[0].passedCount).toBe(2)
      expect(result[0].failedCount).toBe(1)
    })

    it('should throw error on failure', async () => {
      prisma.scenario.findMany.mockRejectedValue(new Error('DB error'))

      await expect(getMostExecutedScenarios(userId)).rejects.toThrow('Failed to get most executed scenarios')
    })
  })

  describe('filterScenarios', () => {
    it('should filter scenarios with options', async () => {
      prisma.scenario.findMany.mockResolvedValue([
        {
          id: '1', name: 'Test', description: 'desc', url: 'http://test.com', steps: 5,
          executions: [{ status: 'PASSED' }, { status: 'PASSED' }]
        }
      ])
      prisma.scenario.count.mockResolvedValue(1)

      const result = await filterScenarios(userId, { minSteps: 1, maxSteps: 10 })

      expect(result.scenarios).toHaveLength(1)
      expect(result.scenarios[0].successRate).toBe(100)
    })

    it('should filter by minimum executions', async () => {
      prisma.scenario.findMany.mockResolvedValue([
        { id: '1', name: 'Few', executions: [{ status: 'PASSED' }] },
        { id: '2', name: 'Many', executions: [{ status: 'PASSED' }, { status: 'FAILED' }, { status: 'PASSED' }] }
      ])
      prisma.scenario.count.mockResolvedValue(2)

      const result = await filterScenarios(userId, { minExecutions: 2 })

      expect(result.scenarios).toHaveLength(1)
      expect(result.scenarios[0].name).toBe('Many')
    })

    it('should filter with search text', async () => {
      prisma.scenario.findMany.mockResolvedValue([])
      prisma.scenario.count.mockResolvedValue(0)

      const result = await filterScenarios(userId, { searchText: 'login' })

      expect(result.scenarios).toHaveLength(0)
    })

    it('should throw error on failure', async () => {
      prisma.scenario.findMany.mockRejectedValue(new Error('DB error'))

      await expect(filterScenarios(userId)).rejects.toThrow('Advanced filter failed')
    })
  })

  describe('globalSearch', () => {
    const MODELS = [
      'scenario',
      'issue',
      'testRun',
      'scenarioFolder',
      'testChain',
      'testEnvironment',
      'testSchedule',
      'user',
    ]

    beforeEach(() => {
      for (const model of MODELS) {
        prisma[model].findMany.mockResolvedValue([])
        prisma[model].count.mockResolvedValue(0)
      }
    })

    it('returns empty groups for a blank query without touching the database', async () => {
      const result = await globalSearch(userId, { q: '   ', role: 'ADMIN' })

      expect(result.query).toBe('')
      expect(result.total).toBe(0)
      expect(GLOBAL_SEARCH_GROUP_KEYS.every((key) => result.groups[key].items.length === 0)).toBe(true)
      expect(prisma.scenario.findMany).not.toHaveBeenCalled()
      expect(prisma.issue.findMany).not.toHaveBeenCalled()
    })

    it('collapses whitespace in the search term', async () => {
      const result = await globalSearch(userId, { q: '  login   flow  ', role: 'USER' })

      expect(result.query).toBe('login flow')
      expect(prisma.scenario.findMany.mock.calls[0][0].where.OR[0]).toEqual({
        name: { contains: 'login flow', mode: 'insensitive' },
      })
    })

    it('searches own cases by name, url, code and tag', async () => {
      await globalSearch(userId, { q: 'login', role: 'USER' })

      const args = prisma.scenario.findMany.mock.calls[0][0]
      expect(args.where.userId).toBe(userId)
      expect(args.where.OR).toContainEqual({ scenarioCode: { contains: 'login', mode: 'insensitive' } })
      expect(args.where.OR).toContainEqual({ tags: { has: 'login' } })
    })

    it('finds bugs by BUG-<number> reference and keeps archived bugs searchable', async () => {
      await globalSearch(userId, { q: 'BUG-12', role: 'USER' })

      const issueWhere = prisma.issue.findMany.mock.calls[0][0].where
      const searchClause = issueWhere.AND[1]
      expect(searchClause.OR).toContainEqual({ number: 12 })
      expect(JSON.stringify(issueWhere)).not.toContain('archivedAt')
    })

    it('skips admin-only groups and scopes test runs for a tester', async () => {
      const result = await globalSearch(userId, { q: 'login', role: 'USER' })

      expect(prisma.testChain.findMany).not.toHaveBeenCalled()
      expect(prisma.testEnvironment.findMany).not.toHaveBeenCalled()
      expect(prisma.testSchedule.findMany).not.toHaveBeenCalled()
      expect(prisma.user.findMany).not.toHaveBeenCalled()
      expect(result.groups.chains).toEqual({ total: 0, items: [] })
      expect(result.groups.users).toEqual({ total: 0, items: [] })
      expect(prisma.testRun.findMany.mock.calls[0][0].where.AND[0]).toEqual({ createdById: userId })
    })

    it('includes environments for LEAD but not admin tools', async () => {
      await globalSearch(userId, { q: 'login', role: 'LEAD' })

      expect(prisma.testEnvironment.findMany).toHaveBeenCalled()
      expect(prisma.testChain.findMany).not.toHaveBeenCalled()
      expect(prisma.testSchedule.findMany).not.toHaveBeenCalled()
      expect(prisma.user.findMany).not.toHaveBeenCalled()
    })

    it('searches team test runs for VIEWER', async () => {
      await globalSearch(userId, { q: 'login', role: 'VIEWER' })

      expect(prisma.testRun.findMany.mock.calls[0][0].where.AND[0]).toEqual({})
    })

    it('caps the per-group limit', async () => {
      await globalSearch(userId, { q: 'login', role: 'USER', limit: 99 })

      expect(prisma.scenario.findMany.mock.calls[0][0].take).toBe(GLOBAL_SEARCH_MAX_LIMIT)
    })

    it('throws a readable error on failure', async () => {
      prisma.scenario.findMany.mockRejectedValue(new Error('DB error'))

      await expect(globalSearch(userId, { q: 'login', role: 'USER' })).rejects.toThrow('Global search failed')
    })

    it('groups results across every entity for ADMIN', async () => {
      prisma.scenario.findMany.mockResolvedValue([
        { id: 'sc-1', scenarioCode: 'DEMO-00001', name: 'Login flow', folder: { name: 'Auth' }, updatedAt: new Date() },
      ])
      prisma.scenario.count.mockResolvedValue(1)
      prisma.issue.findMany.mockResolvedValue([
        { id: 'is-1', number: 7, title: 'Login 500', status: 'OPEN', severity: 'HIGH', archivedAt: null, updatedAt: new Date() },
      ])
      prisma.issue.count.mockResolvedValue(1)
      prisma.testRun.findMany.mockResolvedValue([
        { id: 'run-1', title: 'Login regression', status: 'OPEN', updatedAt: new Date(), _count: { items: 4 } },
      ])
      prisma.testRun.count.mockResolvedValue(1)
      prisma.scenarioFolder.findMany.mockResolvedValue([
        { id: 'f-1', name: 'Login module', parentId: null, _count: { scenarios: 3 } },
      ])
      prisma.scenarioFolder.count.mockResolvedValue(1)
      prisma.testChain.findMany.mockResolvedValue([
        { id: 'ch-1', name: 'Login chain', description: null, steps: 2, isActive: true },
      ])
      prisma.testChain.count.mockResolvedValue(1)
      prisma.testEnvironment.findMany.mockResolvedValue([
        { id: 'env-1', name: 'Staging login', baseUrl: 'https://stg.test', isDefault: true },
      ])
      prisma.testEnvironment.count.mockResolvedValue(1)
      prisma.testSchedule.findMany.mockResolvedValue([
        { id: 'sch-1', frequency: 'DAILY', timeOfDay: '09:00', isActive: true, scenario: { id: 'sc-1', name: 'Login flow' } },
      ])
      prisma.testSchedule.count.mockResolvedValue(1)
      prisma.user.findMany.mockResolvedValue([
        { id: 'u-2', name: 'Login Admin', email: 'login@test.dev', role: 'ADMIN', isActive: true },
      ])
      prisma.user.count.mockResolvedValue(1)

      const result = await globalSearch(userId, { q: 'login', role: 'ADMIN' })

      expect(result.total).toBe(8)
      expect(result.groups.scenarios.items[0]).toMatchObject({
        id: 'sc-1',
        scenarioCode: 'DEMO-00001',
        name: 'Login flow',
        folderName: 'Auth',
      })
      expect(result.groups.issues.items[0]).toMatchObject({ id: 'is-1', number: 7, status: 'OPEN', archivedAt: null })
      expect(result.groups.testRuns.items[0]).toMatchObject({ id: 'run-1', itemCount: 4 })
      expect(result.groups.folders.items[0]).toMatchObject({ id: 'f-1', caseCount: 3 })
      expect(result.groups.chains.items[0]).toMatchObject({ id: 'ch-1', steps: 2 })
      expect(result.groups.environments.items[0]).toMatchObject({ id: 'env-1', baseUrl: 'https://stg.test' })
      expect(result.groups.schedules.items[0]).toMatchObject({ id: 'sch-1', scenarioName: 'Login flow' })
      expect(result.groups.users.items[0]).toMatchObject({ id: 'u-2', email: 'login@test.dev' })
    })
  })
})
