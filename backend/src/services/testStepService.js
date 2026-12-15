import { prisma } from '../lib/prisma.js'
import { canReadTeamQa } from '../constants/roles.js'
import { sanitizeRichText } from '../utils/richText.js'

function assertCanReadScenario(scenario, userId, role) {
  if (!scenario) {
    throw Object.assign(new Error('Scenario not found or unauthorized'), { status: 404 })
  }
  if (scenario.userId !== userId && !canReadTeamQa(role)) {
    throw Object.assign(new Error('Scenario not found or unauthorized'), { status: 403 })
  }
}

/**
 * Create a test step for a scenario
 */
export async function createTestStep(scenarioId, userId, data) {
  const { type, description, selector, value, metadata, expectedResult } = data
  let requestedStepNumber = data.stepNumber

  try {
    // Verify scenario belongs to user
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId }
    })

    if (!scenario || scenario.userId !== userId) {
      throw new Error('Scenario not found or unauthorized')
    }

    // Validate step data
    if (!type) {
      throw new Error('Step type is required')
    }

    // Get the next step number if not provided, using a transaction to avoid
    // race conditions and unique constraint collisions
    let step
    let retries = 3
    while (retries > 0) {
      try {
        step = await prisma.$transaction(async (tx) => {
          let nextStepNumber = requestedStepNumber
          if (!nextStepNumber) {
            const lastStep = await tx.testStep.findFirst({
              where: { scenarioId },
              orderBy: { stepNumber: 'desc' }
            })
            nextStepNumber = (lastStep?.stepNumber || 0) + 1
          }

          return tx.testStep.create({
            data: {
              scenarioId,
              stepNumber: nextStepNumber,
              type,
              description: description == null ? '' : sanitizeRichText(String(description)),
              expectedResult: expectedResult != null ? sanitizeRichText(String(expectedResult)) : null,
              selector: selector || null,
              value: value || null,
              metadata: metadata ? JSON.stringify(metadata) : null
            }
          })
        })
        break // success
      } catch (err) {
        if (err.code === 'P2002' && retries > 1) {
          // Unique constraint on stepNumber — recalculate and retry
          retries--
          requestedStepNumber = null
          continue
        }
        throw err
      }
    }

    // Update scenario steps count
    const stepCount = await prisma.testStep.count({
      where: { scenarioId }
    })

    await prisma.scenario.update({
      where: { id: scenarioId },
      data: { steps: stepCount }
    })

    return step
  } catch (error) {
    throw new Error(`Failed to create test step: ${error.message}`)
  }
}

/**
 * Get all test steps for a scenario
 */
export async function getTestSteps(scenarioId, userId, options = {}) {
  const {
    skip = 0,
    take = 50,
    orderBy = 'stepNumber',
    orderDirection = 'asc',
    role,
  } = options

  try {
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId },
      select: { id: true, userId: true },
    })
    assertCanReadScenario(scenario, userId, role)

    const steps = await prisma.testStep.findMany({
      where: { scenarioId },
      orderBy: {
        [orderBy]: orderDirection
      },
      skip,
      take,
      include: {
        attachments: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            filename: true,
            originalName: true,
            mimeType: true,
            size: true,
            url: true,
            kind: true,
            createdAt: true,
            testStepId: true,
          },
        },
      },
    })

    const total = await prisma.testStep.count({
      where: { scenarioId }
    })

    return {
      steps,
      total,
      hasMore: skip + take < total
    }
  } catch (error) {
    if (error.status) throw error
    throw Object.assign(new Error(`Failed to get test steps: ${error.message}`), {
      status: 500,
    })
  }
}

/**
 * Get a single test step
 */
export async function getTestStep(stepId, userId) {
  try {
    const step = await prisma.testStep.findUnique({
      where: { id: stepId },
      include: {
        scenario: {
          select: { userId: true }
        },
        attachments: {
          orderBy: { createdAt: 'asc' },
        },
      }
    })

    if (!step || step.scenario.userId !== userId) {
      throw new Error('Test step not found or unauthorized')
    }

    return step
  } catch (error) {
    throw new Error(`Failed to get test step: ${error.message}`)
  }
}

/**
 * Update a test step
 */
export async function updateTestStep(stepId, userId, data) {
  try {
    // Verify ownership
    const step = await prisma.testStep.findUnique({
      where: { id: stepId },
      include: {
        scenario: {
          select: { userId: true }
        }
      }
    })

    if (!step || step.scenario.userId !== userId) {
      throw new Error('Test step not found or unauthorized')
    }

    const updated = await prisma.testStep.update({
      where: { id: stepId },
      data: {
        type: data.type || step.type,
        description:
          data.description !== undefined && data.description !== null
            ? sanitizeRichText(String(data.description))
            : step.description,
        selector: data.selector ?? step.selector,
        value: data.value ?? step.value,
        metadata: data.metadata || step.metadata,
        ...(data.expectedResult !== undefined && {
          expectedResult:
            data.expectedResult == null ? null : sanitizeRichText(String(data.expectedResult)),
        }),
      }
    })

    return updated
  } catch (error) {
    throw new Error(`Failed to update test step: ${error.message}`)
  }
}

/**
 * Batch update test steps (Batch Fix Mode)
 */
export async function batchUpdateTestSteps(scenarioId, userId, updates) {
  try {
    // Verify scenario belongs to user
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId }
    })

    if (!scenario || scenario.userId !== userId) {
      throw new Error('Scenario not found or unauthorized')
    }

    if (!Array.isArray(updates) || updates.length === 0) {
      throw new Error('Updates array is required and must not be empty')
    }

    // Validate all updates first
    const validUpdates = []
    for (const update of updates) {
      const { stepId, selector, ...otherData } = update
      if (!stepId) {
        throw new Error('Each update must include stepId')
      }

      // Verify step belongs to this scenario
      const step = await prisma.testStep.findUnique({
        where: { id: stepId },
        select: { scenarioId: true, type: true, description: true, value: true, metadata: true }
      })

      if (!step || step.scenarioId !== scenarioId) {
        throw new Error(`Step ${stepId} not found in this scenario`)
      }

      validUpdates.push({ stepId, selector, ...otherData })
    }

    // Perform all updates
    const results = []
    for (const update of validUpdates) {
      const { stepId, ...updateData } = update
      const updated = await prisma.testStep.update({
        where: { id: stepId },
        data: updateData
      })
      results.push(updated)
    }

    return {
      message: `${results.length} step(s) updated successfully`,
      updated: results.length,
      steps: results
    }
  } catch (error) {
    throw new Error(`Failed to batch update steps: ${error.message}`)
  }
}

/**
 * Delete a test step
 */
export async function deleteTestStep(stepId, userId) {
  try {
    // Verify ownership
    const step = await prisma.testStep.findUnique({
      where: { id: stepId },
      include: {
        scenario: {
          select: { userId: true, id: true }
        }
      }
    })

    if (!step || step.scenario.userId !== userId) {
      throw new Error('Test step not found or unauthorized')
    }

    // Delete the step
    await prisma.testStep.delete({
      where: { id: stepId }
    })

    // Renumber remaining steps so gaps (1,5,6) don't accumulate
    const remainingSteps = await prisma.testStep.findMany({
      where: { scenarioId: step.scenarioId },
      orderBy: { stepNumber: 'asc' }
    })

    for (let i = 0; i < remainingSteps.length; i++) {
      if (remainingSteps[i].stepNumber !== i + 1) {
        await prisma.testStep.update({
          where: { id: remainingSteps[i].id },
          data: { stepNumber: i + 1 }
        })
      }
    }

    await prisma.scenario.update({
      where: { id: step.scenarioId },
      data: { steps: remainingSteps.length }
    })

    return { message: 'Test step deleted successfully' }
  } catch (error) {
    throw new Error(`Failed to delete test step: ${error.message}`)
  }
}

/**
 * Bulk delete test steps
 */
export async function bulkDeleteTestSteps(scenarioId, stepIds, userId) {
  try {
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId }
    })

    if (!scenario || scenario.userId !== userId) {
      throw new Error('Scenario not found or unauthorized')
    }

    // Delete all specified steps that belong to this scenario
    const result = await prisma.testStep.deleteMany({
      where: {
        id: { in: stepIds },
        scenarioId
      }
    })

    // Reorder remaining steps
    const remainingSteps = await prisma.testStep.findMany({
      where: { scenarioId },
      orderBy: { stepNumber: 'asc' }
    })

    for (let i = 0; i < remainingSteps.length; i++) {
      if (remainingSteps[i].stepNumber !== i + 1) {
        await prisma.testStep.update({
          where: { id: remainingSteps[i].id },
          data: { stepNumber: i + 1 }
        })
      }
    }

    // Update scenario steps count
    await prisma.scenario.update({
      where: { id: scenarioId },
      data: { steps: remainingSteps.length }
    })

    return { message: `${result.count} step(s) deleted successfully`, deleted: result.count }
  } catch (error) {
    throw new Error(`Failed to bulk delete steps: ${error.message}`)
  }
}

/**
 * Reorder test steps within a scenario
 */
export async function reorderSteps(scenarioId, userId, stepOrders) {
  try {
    // Verify scenario belongs to user
    const scenario = await prisma.scenario.findUnique({
      where: { id: scenarioId }
    })

    if (!scenario || scenario.userId !== userId) {
      throw new Error('Scenario not found or unauthorized')
    }

    // Use temporary step numbers to avoid unique constraint violations
    const maxStepNumber = stepOrders.length + 1000 // Start temporary numbers high

    // First pass: assign temporary step numbers
    for (let i = 0; i < stepOrders.length; i++) {
      const { stepId } = stepOrders[i]

      // Verify step belongs to this scenario
      const step = await prisma.testStep.findUnique({
        where: { id: stepId }
      })

      if (!step || step.scenarioId !== scenarioId) {
        throw new Error(`Step ${stepId} not found in scenario`)
      }

      await prisma.testStep.update({
        where: { id: stepId },
        data: { stepNumber: maxStepNumber + i }
      })
    }

    // Second pass: assign final step numbers
    const updated = []
    for (let i = 0; i < stepOrders.length; i++) {
      const { stepId, sequenceNumber } = stepOrders[i]
      const finalStepNumber = sequenceNumber || i + 1

      const updatedStep = await prisma.testStep.update({
        where: { id: stepId },
        data: { stepNumber: finalStepNumber }
      })
      updated.push(updatedStep)
    }

    return updated
  } catch (error) {
    throw new Error(`Failed to reorder steps: ${error.message}`)
  }
}

/**
 * Get step types (predefined action types)
 */
export function getStepTypes() {
  return [
    {
      type: 'NAVIGATE',
      description: 'Navigate to a URL',
      fields: ['url']
    },
    {
      type: 'CLICK',
      description: 'Click on an element',
      fields: ['selector']
    },
    {
      type: 'FILL',
      description: 'Fill a form field',
      fields: ['selector', 'value']
    },
    {
      type: 'WAIT',
      description: 'Wait for a specified time',
      fields: ['duration']
    },
    {
      type: 'ASSERTION',
      description: 'Assert a condition',
      fields: ['selector', 'condition', 'value']
    },
    {
      type: 'SCREENSHOT',
      description: 'Take a screenshot',
      fields: ['filename']
    },
    {
      type: 'API_CALL',
      description: 'Make an API call',
      fields: ['url', 'method', 'body']
    }
  ]
}

/**
 * Validate a step against its type
 */
export function validateStep(stepType, stepData) {
  const types = getStepTypes()
  const typeDefinition = types.find((t) => t.type === stepType)

  if (!typeDefinition) {
    return { valid: false, error: `Invalid step type: ${stepType}` }
  }

  // Check required fields based on type
  if (!stepData.description) {
    return { valid: false, error: 'Description is required' }
  }

  return { valid: true }
}
