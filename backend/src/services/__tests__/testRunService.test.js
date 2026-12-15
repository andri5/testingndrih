jest.mock('../../lib/prisma.js', () => ({
  prisma: {
    testRun: { findFirst: jest.fn() },
    testRunItem: { update: jest.fn(), createMany: jest.fn() },
    scenario: { findMany: jest.fn() },
    issue: { findFirst: jest.fn() },
  },
}))

jest.mock('../issueService.js', () => ({
  createManualIssue: jest.fn(),
  createIssueFromExecution: jest.fn(),
}))

import { prisma } from '../../lib/prisma.js'
import { createManualIssue } from '../issueService.js'
import { updateTestRunItem, addCasesToRun } from '../testRunService.js'

function makeRun({ itemStatus = 'NOT_RUN', item = {}, status = 'OPEN' } = {}) {
  return {
    id: 'run1',
    title: 'Sprint 12',
    status,
    createdById: 'u1',
    items: [
      {
        id: 'item1',
        scenarioId: 'sc1',
        status: itemStatus,
        notes: null,
        executionId: null,
        scenario: { id: 'sc1', name: 'Login Test', scenarioCode: 'ERN-00001' },
        ...item,
      },
    ],
  }
}

describe('testRunService.updateTestRunItem', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.testRunItem.update.mockResolvedValue({})
    prisma.testRun.findFirst.mockResolvedValue(makeRun())
    prisma.issue.findFirst.mockResolvedValue(null)
    createManualIssue.mockResolvedValue({ id: 'iss1', source: 'AUTO' })
  })

  test('FAILED result auto-creates a bug in Bug Management', async () => {
    await updateTestRunItem('u1', 'run1', 'item1', {
      status: 'FAILED',
      notes: 'Button missing',
    })

    expect(prisma.testRunItem.update).toHaveBeenCalledWith({
      where: { id: 'item1' },
      data: expect.objectContaining({ status: 'FAILED', notes: 'Button missing' }),
    })
    expect(createManualIssue).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({
        scenarioId: 'sc1',
        severity: 'HIGH',
        source: 'AUTO',
        title: expect.stringContaining('Login Test'),
        description: expect.stringContaining('Test Run ID: run1'),
      })
    )
  })

  test('BLOCKED result auto-creates a MEDIUM bug', async () => {
    await updateTestRunItem('u1', 'run1', 'item1', {
      status: 'BLOCKED',
      notes: 'Env down',
    })
    expect(createManualIssue).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ severity: 'MEDIUM', source: 'AUTO' })
    )
  })

  test('does not duplicate a bug when an open issue already exists', async () => {
    prisma.issue.findFirst.mockResolvedValue({ id: 'existing' })
    await updateTestRunItem('u1', 'run1', 'item1', {
      status: 'FAILED',
      notes: 'Again',
    })
    expect(createManualIssue).not.toHaveBeenCalled()
  })

  test('PASSED result does not create a bug', async () => {
    await updateTestRunItem('u1', 'run1', 'item1', { status: 'PASSED' })
    expect(createManualIssue).not.toHaveBeenCalled()
  })

  test('FAILED requires notes', async () => {
    await expect(
      updateTestRunItem('u1', 'run1', 'item1', { status: 'FAILED' })
    ).rejects.toMatchObject({ status: 400 })
    expect(createManualIssue).not.toHaveBeenCalled()
  })
})

describe('testRunService.addCasesToRun', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    prisma.testRunItem.createMany.mockResolvedValue({ count: 1 })
    prisma.scenario.findMany.mockResolvedValue([
      { id: 'sc1', ownerId: 'u1' },
      { id: 'sc2', ownerId: 'u1' },
    ])
    prisma.testRun.findFirst.mockResolvedValue(makeRun())
  })

  test('adds newly created scenarios that are not yet in the run', async () => {
    await addCasesToRun('u1', 'run1', ['sc1', 'sc2'])

    expect(prisma.testRunItem.createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ testRunId: 'run1', scenarioId: 'sc2' })],
    })
  })

  test('rejects adding to a closed run', async () => {
    prisma.testRun.findFirst.mockResolvedValue(makeRun({ status: 'CLOSED' }))
    await expect(addCasesToRun('u1', 'run1', ['sc2'])).rejects.toMatchObject({ status: 400 })
  })
})
