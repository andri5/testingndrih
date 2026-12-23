import { prisma } from '../lib/prisma.js'
import { withLiveStepCount } from './scenarioService.js'

/**
 * Search scenarios with filters
 */
export async function searchScenarios(userId, options = {}) {
  const {
    query = '',
    skip = 0,
    take = 20,
    orderBy = 'createdAt',
    orderDirection = 'desc',
    startDate = null,
    endDate = null,
    favoritesOnly = false,
    tag = null,
    folderId = undefined,
    unfiled = false,
    includeDescendants = false,
  } = options

  try {
    const where = {
      userId,
      OR: query
        ? [
            { name: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
            { url: { contains: query, mode: 'insensitive' } }
          ]
        : undefined
    }

    if (favoritesOnly) where.isFavorite = true
    if (tag) where.tags = { has: tag }

    if (unfiled) {
      where.folderId = null
    } else if (folderId) {
      if (includeDescendants) {
        const folders = await prisma.scenarioFolder.findMany({
          where: { userId },
          select: { id: true, parentId: true },
        })
        const children = new Map()
        for (const f of folders) {
          const key = f.parentId || '__root__'
          if (!children.has(key)) children.set(key, [])
          children.get(key).push(f.id)
        }
        const ids = [folderId]
        const walk = (id) => {
          for (const childId of children.get(id) || []) {
            ids.push(childId)
            walk(childId)
          }
        }
        walk(folderId)
        where.folderId = { in: ids }
      } else {
        where.folderId = folderId
      }
    }

    // Add date filtering if provided
    if (startDate || endDate) {
      where.createdAt = {}
      if (startDate) where.createdAt.gte = new Date(startDate)
      if (endDate) where.createdAt.lte = new Date(endDate)
    }

    // Clean up undefined OR clause
    if (!query && where.OR) {
      delete where.OR
    }

    const scenarios = await prisma.scenario.findMany({
      where,
      skip,
      take,
      orderBy: [
        { isFavorite: 'desc' },
        { [orderBy]: orderDirection },
      ],
      select: {
        id: true,
        scenarioCode: true,
        name: true,
        description: true,
        priority: true,
        caseType: true,
        polarity: true,
        url: true,
        steps: true,
        isFavorite: true,
        tags: true,
        folderId: true,
        sortOrder: true,
        ownerId: true,
        userId: true,
        createdAt: true,
        updatedAt: true,
        folder: { select: { id: true, name: true } },
        owner: { select: { id: true, name: true, email: true } },
        _count: {
          select: { executions: true, testSteps: true },
        },
        // Latest execution → board card "last result" badge (same shape as GET /api/scenarios)
        executions: {
          orderBy: { startTime: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            testType: true,
            totalSteps: true,
            passedSteps: true,
            failedSteps: true,
            startTime: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    })

    const total = await prisma.scenario.count({ where })

    return {
      scenarios: scenarios.map((s) => {
        const mapped = withLiveStepCount(s)
        const last = s.executions?.[0] || null
        const { executions, ...rest } = mapped
        return {
          ...rest,
          lastResult: last,
          executionCount: s._count.executions,
        }
      }),
      total,
      hasMore: skip + take < total
    }
  } catch (error) {
    throw new Error(`Search failed: ${error.message}`)
  }
}

/**
 * Get scenarios grouped by date
 */
export async function getScenariosByDate(userId) {
  try {
    const scenarios = await prisma.scenario.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        createdAt: true
      }
    })

    // Group by date
    const grouped = {}
    scenarios.forEach((scenario) => {
      const date = scenario.createdAt.toLocaleDateString()
      if (!grouped[date]) grouped[date] = []
      grouped[date].push(scenario)
    })

    return grouped
  } catch (error) {
    throw new Error(`Failed to get scenarios by date: ${error.message}`)
  }
}

/**
 * Get recent scenarios
 */
export async function getRecentScenarios(userId, limit = 5) {
  try {
    return await prisma.scenario.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        name: true,
        url: true,
        steps: true,
        updatedAt: true,
        createdAt: true,
        _count: {
          select: { testSteps: true }
        }
      }
    })
  } catch (error) {
    throw new Error(`Failed to get recent scenarios: ${error.message}`)
  }
}

/**
 * Get most executed scenarios
 */
export async function getMostExecutedScenarios(userId, limit = 10) {
  try {
    const scenarios = await prisma.scenario.findMany({
      where: { userId },
      include: {
        executions: true
      },
      orderBy: {
        executions: {
          _count: 'desc'
        }
      },
      take: limit
    })

    return scenarios.map((s) => ({
      id: s.id,
      name: s.name,
      url: s.url,
      steps: s.steps,
      executionCount: s.executions.length,
      passedCount: s.executions.filter((e) => e.status === 'PASSED').length,
      failedCount: s.executions.filter((e) => e.status === 'FAILED').length
    }))
  } catch (error) {
    throw new Error(`Failed to get most executed scenarios: ${error.message}`)
  }
}

/**
 * Advanced filter scenarios
 */
export async function filterScenarios(userId, options = {}) {
  const {
    minSteps = 0,
    maxSteps = Infinity,
    minExecutions = 0,
    searchText = '',
    skip = 0,
    take = 20
  } = options

  try {
    // This requires a more complex query with execution counting
    const scenarios = await prisma.scenario.findMany({
      where: {
        userId,
        steps: {
          gte: minSteps,
          lte: maxSteps
        },
        ...(searchText && {
          OR: [
            { name: { contains: searchText, mode: 'insensitive' } },
            { description: { contains: searchText, mode: 'insensitive' } }
          ]
        })
      },
      include: {
        executions: {
          select: { status: true }
        }
      },
      skip,
      take
    })

    // Filter by minimum executions
    const filtered = scenarios.filter((s) => s.executions.length >= minExecutions)

    const total = await prisma.scenario.count({
      where: {
        userId,
        steps: {
          gte: minSteps,
          lte: maxSteps
        }
      }
    })

    return {
      scenarios: filtered.map((s) => ({
        id: s.id,
        name: s.name,
        description: s.description,
        url: s.url,
        steps: s.steps,
        executionCount: s.executions.length,
        successRate:
          s.executions.length > 0
            ? (s.executions.filter((e) => e.status === 'PASSED').length /
                s.executions.length) *
              100
            : 0
      })),
      total,
      hasMore: skip + take < total
    }
  } catch (error) {
    throw new Error(`Advanced filter failed: ${error.message}`)
  }
}
