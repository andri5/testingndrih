import { prisma } from '../lib/prisma.js'
import { withLiveStepCount } from './scenarioService.js'
import { ownedScopeWhere } from './issueService.js'
import { canMutateEnvironments, canReadTeamQa } from '../constants/roles.js'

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

/** Max items per entity group in the global (Ctrl+K) search. */
export const GLOBAL_SEARCH_GROUP_LIMIT = 5
export const GLOBAL_SEARCH_MAX_LIMIT = 10
export const GLOBAL_SEARCH_GROUP_KEYS = [
  'scenarios',
  'issues',
  'testRuns',
  'folders',
  'chains',
  'environments',
  'schedules',
  'users',
]

/** Trim, collapse whitespace and cap the term (same max as the UI search field rule). */
function normalizeGlobalTerm(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 120)
}

/** `BUG-12`, `#12` or `12` → 12, so bugs can be found by their number. */
function parseIssueNumber(term) {
  const match = /^(?:bug[-_\s]?|#)?(\d{1,9})$/i.exec(term)
  if (!match) return null
  const num = Number(match[1])
  return Number.isInteger(num) && num > 0 ? num : null
}

function emptyGlobalGroup() {
  return { total: 0, items: [] }
}

function emptyGlobalGroups() {
  const groups = {}
  for (const key of GLOBAL_SEARCH_GROUP_KEYS) groups[key] = emptyGlobalGroup()
  return groups
}

/** Run a `findMany` + `count` pair and return `{ items, total }`. */
async function countedGroup(itemsPromise, totalPromise) {
  const [items, total] = await Promise.all([itemsPromise, totalPromise])
  return { items, total }
}

/**
 * Global search across every entity the user is allowed to see (Ctrl+K palette).
 * Scope mirrors the matching list page:
 * - Cases / folders / chains / environments / schedules / users: own records (admin tools are ADMIN-only)
 * - Bugs: same scope as the Bugs list, archived bugs included
 * - Test runs: team-wide for ADMIN / LEAD / VIEWER, own runs for USER
 */
export async function globalSearch(userId, { q = '', role = 'USER', limit } = {}) {
  const term = normalizeGlobalTerm(q)
  const groups = emptyGlobalGroups()
  if (!term || !userId) return { query: term, total: 0, groups }

  const take = Math.min(
    Math.max(Number(limit) || GLOBAL_SEARCH_GROUP_LIMIT, 1),
    GLOBAL_SEARCH_MAX_LIMIT
  )
  const termFilter = { contains: term, mode: 'insensitive' }
  const issueNumber = parseIssueNumber(term)
  const canUseAdminTools = role === 'ADMIN'
  const canUseEnvironments = canMutateEnvironments(role)
  const teamRuns = canReadTeamQa(role)
  const skip = Promise.resolve(emptyGlobalGroup())

  const scenarioWhere = {
    userId,
    OR: [
      { name: termFilter },
      { description: termFilter },
      { url: termFilter },
      { scenarioCode: termFilter },
      { tags: { has: term } },
    ],
  }
  const issueWhere = {
    AND: [
      ownedScopeWhere(userId),
      {
        OR: [
          { title: termFilter },
          { description: termFilter },
          { tags: { has: term } },
          ...(issueNumber ? [{ number: issueNumber }] : []),
        ],
      },
    ],
  }
  const testRunWhere = {
    AND: [
      teamRuns ? {} : { createdById: userId },
      { OR: [{ title: termFilter }, { description: termFilter }] },
    ],
  }
  const folderWhere = { userId, name: termFilter }
  const chainWhere = {
    userId,
    OR: [{ name: termFilter }, { description: termFilter }],
  }
  const environmentWhere = {
    userId,
    OR: [{ name: termFilter }, { description: termFilter }, { baseUrl: termFilter }],
  }
  const scheduleWhere = {
    userId,
    OR: [
      { frequency: termFilter },
      { scenario: { name: termFilter } },
      { scenario: { scenarioCode: termFilter } },
    ],
  }
  const userWhere = { OR: [{ name: termFilter }, { email: termFilter }] }

  try {
    const [
      scenarioGroup,
      issueGroup,
      testRunGroup,
      folderGroup,
      chainGroup,
      environmentGroup,
      scheduleGroup,
      userGroup,
    ] = await Promise.all([
      countedGroup(
        prisma.scenario.findMany({
          where: scenarioWhere,
          orderBy: { updatedAt: 'desc' },
          take,
          select: {
            id: true,
            scenarioCode: true,
            name: true,
            updatedAt: true,
            folder: { select: { name: true } },
          },
        }),
        prisma.scenario.count({ where: scenarioWhere })
      ),
      countedGroup(
        prisma.issue.findMany({
          where: issueWhere,
          orderBy: { updatedAt: 'desc' },
          take,
          select: {
            id: true,
            number: true,
            title: true,
            status: true,
            severity: true,
            archivedAt: true,
            updatedAt: true,
          },
        }),
        prisma.issue.count({ where: issueWhere })
      ),
      countedGroup(
        prisma.testRun.findMany({
          where: testRunWhere,
          orderBy: { updatedAt: 'desc' },
          take,
          select: {
            id: true,
            title: true,
            status: true,
            updatedAt: true,
            _count: { select: { items: true } },
          },
        }),
        prisma.testRun.count({ where: testRunWhere })
      ),
      countedGroup(
        prisma.scenarioFolder.findMany({
          where: folderWhere,
          orderBy: { name: 'asc' },
          take,
          select: {
            id: true,
            name: true,
            parentId: true,
            _count: { select: { scenarios: true } },
          },
        }),
        prisma.scenarioFolder.count({ where: folderWhere })
      ),
      canUseAdminTools
        ? countedGroup(
            prisma.testChain.findMany({
              where: chainWhere,
              orderBy: { updatedAt: 'desc' },
              take,
              select: { id: true, name: true, description: true, steps: true, isActive: true },
            }),
            prisma.testChain.count({ where: chainWhere })
          )
        : skip,
      canUseEnvironments
        ? countedGroup(
            prisma.testEnvironment.findMany({
              where: environmentWhere,
              orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
              take,
              select: { id: true, name: true, baseUrl: true, isDefault: true },
            }),
            prisma.testEnvironment.count({ where: environmentWhere })
          )
        : skip,
      canUseAdminTools
        ? countedGroup(
            prisma.testSchedule.findMany({
              where: scheduleWhere,
              orderBy: { updatedAt: 'desc' },
              take,
              select: {
                id: true,
                frequency: true,
                timeOfDay: true,
                isActive: true,
                scenario: { select: { id: true, name: true } },
              },
            }),
            prisma.testSchedule.count({ where: scheduleWhere })
          )
        : skip,
      canUseAdminTools
        ? countedGroup(
            prisma.user.findMany({
              where: userWhere,
              orderBy: { name: 'asc' },
              take,
              select: { id: true, name: true, email: true, role: true, isActive: true },
            }),
            prisma.user.count({ where: userWhere })
          )
        : skip,
    ])

    groups.scenarios = {
      total: scenarioGroup.total,
      items: scenarioGroup.items.map((s) => ({
        id: s.id,
        scenarioCode: s.scenarioCode || null,
        name: s.name,
        folderName: s.folder?.name || null,
        updatedAt: s.updatedAt,
      })),
    }
    groups.issues = {
      total: issueGroup.total,
      items: issueGroup.items.map((i) => ({
        id: i.id,
        number: i.number,
        title: i.title,
        status: i.status,
        severity: i.severity,
        archivedAt: i.archivedAt || null,
        updatedAt: i.updatedAt,
      })),
    }
    groups.testRuns = {
      total: testRunGroup.total,
      items: testRunGroup.items.map((r) => ({
        id: r.id,
        title: r.title,
        status: r.status,
        itemCount: r._count?.items ?? 0,
        updatedAt: r.updatedAt,
      })),
    }
    groups.folders = {
      total: folderGroup.total,
      items: folderGroup.items.map((f) => ({
        id: f.id,
        name: f.name,
        parentId: f.parentId || null,
        caseCount: f._count?.scenarios ?? 0,
      })),
    }
    groups.chains = {
      total: chainGroup.total,
      items: chainGroup.items.map((c) => ({
        id: c.id,
        name: c.name,
        description: c.description || null,
        steps: c.steps ?? 0,
        isActive: c.isActive,
      })),
    }
    groups.environments = {
      total: environmentGroup.total,
      items: environmentGroup.items.map((e) => ({
        id: e.id,
        name: e.name,
        baseUrl: e.baseUrl || null,
        isDefault: e.isDefault,
      })),
    }
    groups.schedules = {
      total: scheduleGroup.total,
      items: scheduleGroup.items.map((s) => ({
        id: s.id,
        frequency: s.frequency,
        timeOfDay: s.timeOfDay || null,
        isActive: s.isActive,
        scenarioId: s.scenario?.id || null,
        scenarioName: s.scenario?.name || null,
      })),
    }
    groups.users = {
      total: userGroup.total,
      items: userGroup.items.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        isActive: u.isActive,
      })),
    }

    const total = GLOBAL_SEARCH_GROUP_KEYS.reduce((sum, key) => sum + groups[key].total, 0)
    return { query: term, total, groups }
  } catch (error) {
    throw new Error(`Global search failed: ${error.message}`)
  }
}

