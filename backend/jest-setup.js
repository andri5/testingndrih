// Jest setup file - Configure Prisma mocks for all tests

// Mock global fetch
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    status: 200,
    json: () => Promise.resolve({ success: true })
  })
)

// Mock prisma module at the lib level
jest.mock('./src/lib/prisma.js', () => {
  // Create individual mock functions that resolve to test data
  const createMock = jest.fn((args) => {
    return Promise.resolve({
      id: 'test-id-' + Date.now(),
      ...args.data
    })
  })

  const findManyMock = jest.fn(() => {
    return Promise.resolve([
      { id: '1', name: 'Test Item 1' },
      { id: '2', name: 'Test Item 2' }
    ])
  })

  const findUniqueMock = jest.fn(({ where }) => {
    return Promise.resolve({
      id: where.id || 'test-id',
      name: 'Test Item'
    })
  })

  const findFirstMock = jest.fn(() => {
    return Promise.resolve({
      id: 'test-id',
      name: 'Test Item'
    })
  })

  const updateMock = jest.fn(({ data, where }) => {
    return Promise.resolve({
      id: where.id,
      ...data
    })
  })

  const updateManyMock = jest.fn(() => {
    return Promise.resolve({ count: 2 })
  })

  const deleteMock = jest.fn(({ where }) => {
    return Promise.resolve({ id: where.id })
  })

  const deletesManyMock = jest.fn(() => {
    return Promise.resolve({ count: 1 })
  })

  const countMock = jest.fn(() => {
    return Promise.resolve(2)
  })

  const createManyMock = jest.fn(() => {
    return Promise.resolve({ count: 2 })
  })

  return {
    prisma: {
      scenario: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: jest.fn(() => Promise.resolve({
          id: 'test-id',
          name: 'Test Scenario',
          userId: 'user-1',
          testSteps: [{ id: 'step-1', type: 'CLICK', description: 'Click test', stepNumber: 1 }]
        })),
        update: updateMock,
        delete: deleteMock,
        count: countMock
      },
      execution: {
        create: jest.fn(() => Promise.resolve({ id: 'exec-1', status: 'PENDING' })),
        findMany: jest.fn(() => Promise.resolve([{ id: 'exec-1', status: 'PASSED' }])),
        findUnique: jest.fn(() => Promise.resolve({ id: 'exec-1', status: 'PASSED' })),
        findFirst: jest.fn(() => Promise.resolve({ id: 'exec-1', status: 'PASSED' })),
        update: jest.fn((args) => Promise.resolve({ id: args.where.id, ...args.data })),
        updateMany: updateManyMock,
        count: countMock
      },
      stepResult: {
        create: jest.fn(() => Promise.resolve({ id: 'sr-1', passed: true })),
        updateMany: jest.fn(() => Promise.resolve({ count: 1 }))
      },
      testStep: {
        create: jest.fn((args) => Promise.resolve({ id: 'step-1', stepNumber: 1, ...args?.data })),
        findMany: jest.fn(() => Promise.resolve([])),
        findUnique: jest.fn(() => Promise.resolve({ id: 'step-1', scenarioId: 'scenario-1', stepNumber: 1, type: 'CLICK', description: 'Click button', scenario: { userId: 'user-1' } })),
        findFirst: jest.fn(() => Promise.resolve({ id: 'step-1', stepNumber: 1 })),
        update: jest.fn((args) => Promise.resolve({ id: args?.where?.id || 'step-1', ...args?.data })),
        delete: jest.fn((args) => Promise.resolve({ id: args?.where?.id || 'step-1' })),
        deleteMany: jest.fn(() => Promise.resolve({ count: 1 })),
        count: jest.fn(() => Promise.resolve(3))
      },
      user: {
        create: jest.fn((args) => Promise.resolve({ id: 'user-1', ...args.data })),
        findUnique: jest.fn(() => Promise.resolve(null)),
        findMany: jest.fn(() => Promise.resolve([])),
        update: jest.fn((args) => Promise.resolve({ id: args.where.id, ...args.data })),
        delete: jest.fn(() => Promise.resolve({ id: 'user-1' })),
        count: countMock
      },
      issue: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        count: countMock,
        groupBy: jest.fn(() => Promise.resolve([])),
        aggregate: jest.fn(() => Promise.resolve({ _min: { position: null } }))
      },
      project: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        delete: deleteMock,
        count: countMock
      },
      task: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        delete: deleteMock,
        count: countMock,
        groupBy: jest.fn(() => Promise.resolve([])),
        aggregate: jest.fn(() => Promise.resolve({ _min: { position: null } }))
      },
      scenarioFolder: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        delete: deleteMock,
        count: countMock
      },
      testRun: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        delete: deleteMock,
        count: countMock
      },
      testChain: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        delete: deleteMock,
        count: countMock
      },
      testSchedule: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        delete: deleteMock,
        count: countMock
      },
      apiTest: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        update: updateMock,
        delete: deleteMock
      },
      apiTestResult: {
        create: createMock,
        findMany: findManyMock
      },
      apiToken: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        delete: deleteMock
      },
      notificationSettings: {
        create: createMock,
        findUnique: findUniqueMock,
        update: updateMock
      },
      testEnvironment: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        updateMany: updateManyMock,
        delete: deleteMock,
        count: countMock
      },
      environmentVariable: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        delete: deleteMock
      },
      visualBaseline: {
        create: createMock,
        findMany: findManyMock,
        findUnique: findUniqueMock,
        findFirst: findFirstMock,
        update: updateMock,
        upsert: jest.fn((args) => Promise.resolve({ id: 'vb-1', ...args.create, ...args.update })),
        delete: deleteMock
      },
      visualComparison: {
        create: createMock,
        findMany: findManyMock,
        findFirst: findFirstMock,
        update: updateMock
      },
      agentJob: {
        create: jest.fn((args) =>
          Promise.resolve({
            id: 'agent-job-1',
            status: 'QUEUED',
            executionId: 'exec-1',
            userId: 'user-1',
            scenarioId: 'scenario-1',
            optionsJson: args?.data?.optionsJson || '{}',
            createdAt: new Date(),
            updatedAt: new Date(),
            ...args?.data,
            execution: { id: 'exec-1', status: 'PENDING' },
            scenario: { id: 'scenario-1', name: 'Test', url: 'http://10.0.0.1' },
          })
        ),
        findMany: jest.fn(() => Promise.resolve([])),
        findFirst: jest.fn(() => Promise.resolve(null)),
        findUnique: jest.fn(() => Promise.resolve(null)),
        update: jest.fn((args) => Promise.resolve({ id: args.where.id, ...args.data })),
        updateMany: jest.fn(() => Promise.resolve({ count: 1 })),
        groupBy: jest.fn(() => Promise.resolve([])),
      },
      executionShareLink: {
        create: jest.fn((args) =>
          Promise.resolve({
            id: 'share-1',
            tokenHash: 'hash',
            prefix: 'tsnshare_ab…',
            expiresAt: new Date(Date.now() + 30 * 86400000),
            revokedAt: null,
            lastAccessedAt: null,
            createdAt: new Date(),
            executionId: 'exec-1',
            createdByUserId: 'user-1',
            ...args?.data,
          })
        ),
        findMany: jest.fn(() => Promise.resolve([])),
        findFirst: jest.fn(() => Promise.resolve(null)),
        findUnique: jest.fn(() => Promise.resolve(null)),
        update: jest.fn((args) => Promise.resolve({ id: args.where.id, ...args.data })),
      },
      issueShareLink: {
        create: jest.fn((args) =>
          Promise.resolve({
            id: 'bug-share-1',
            tokenHash: 'hash',
            prefix: 'tsnbug_abc…',
            expiresAt: new Date(Date.now() + 30 * 86400000),
            revokedAt: null,
            lastAccessedAt: null,
            createdAt: new Date(),
            issueId: 'issue-1',
            createdByUserId: 'user-1',
            ...args?.data,
          })
        ),
        findMany: jest.fn(() => Promise.resolve([])),
        findFirst: jest.fn(() => Promise.resolve(null)),
        findUnique: jest.fn(() => Promise.resolve(null)),
        update: jest.fn((args) => Promise.resolve({ id: args.where.id, ...args.data })),
      },
      projectShareLink: {
        create: jest.fn((args) =>
          Promise.resolve({
            id: 'proj-share-1',
            tokenHash: 'hash',
            prefix: 'tsnproj_abc…',
            expiresAt: new Date(Date.now() + 30 * 86400000),
            revokedAt: null,
            lastAccessedAt: null,
            createdAt: new Date(),
            projectId: 'project-1',
            createdByUserId: 'user-1',
            ...args?.data,
          })
        ),
        findMany: jest.fn(() => Promise.resolve([])),
        findFirst: jest.fn(() => Promise.resolve(null)),
        findUnique: jest.fn(() => Promise.resolve(null)),
        update: jest.fn((args) => Promise.resolve({ id: args.where.id, ...args.data })),
      },
      $transaction: jest.fn(async (arg) => {
        if (typeof arg === 'function') return arg({
          stepResult: { create: jest.fn(() => Promise.resolve({ id: 'sr-1' })) },
          execution: { update: jest.fn((a) => Promise.resolve({ id: a.where.id, ...a.data })) },
          agentJob: { update: jest.fn((a) => Promise.resolve({ id: a.where.id, ...a.data })) },
        })
        return Promise.all(arg)
      }),
    }
  }
}, { virtual: true })

// Optional: Reset mocks before each test
beforeEach(() => {
  jest.clearAllMocks()
})
