import {
  assertAiQuota,
  recordAiUsage,
  getAiQuotaStatus,
  AiQuotaError,
  clearAiUsageCache,
} from '../aiUsageService.js'

describe('aiUsageService', () => {
  const userId = 'user-test-1'
  const originalEnv = { ...process.env }

  beforeEach(() => {
    clearAiUsageCache()
    process.env.AI_ENABLED = 'true'
    process.env.OPENAI_API_KEY = 'gsk-test'
    process.env.AI_DAILY_LIMIT_PER_USER = '3'
    process.env.AI_HOURLY_LIMIT_PER_USER = '2'
    process.env.AI_GLOBAL_DAILY_LIMIT = '10'
    delete process.env.AI_POWER_USER_EMAILS
  })

  afterAll(() => {
    process.env = originalEnv
  })

  it('allows requests under quota', () => {
    const status = getAiQuotaStatus(userId)
    expect(status.canUse).toBe(true)
    expect(status.dailyRemaining).toBe(3)
    assertAiQuota(userId)
    recordAiUsage(userId)
    expect(getAiQuotaStatus(userId).dailyRemaining).toBe(2)
  })

  it('blocks when daily user quota exceeded', () => {
    recordAiUsage(userId)
    recordAiUsage(userId)
    recordAiUsage(userId)
    const status = getAiQuotaStatus(userId)
    expect(status.canUse).toBe(false)
    expect(status.blockedReason).toBe('user_daily')
    expect(() => assertAiQuota(userId)).toThrow(AiQuotaError)
  })

  it('exempts power users from quotas and does not spend the shared global budget', () => {
    process.env.AI_DAILY_LIMIT_PER_USER = '1'
    process.env.AI_HOURLY_LIMIT_PER_USER = '1'
    process.env.AI_POWER_USER_EMAILS = 'owner@example.com'

    const owner = { id: 'user-owner', email: ' Owner@Example.com ' }
    const regular = { id: 'user-regular-2', email: 'regular@example.com' }

    recordAiUsage(regular)
    expect(getAiQuotaStatus(regular)).toMatchObject({ canUse: false, blockedReason: 'user_daily' })

    for (let i = 0; i < 5; i += 1) {
      expect(() => assertAiQuota(owner)).not.toThrow()
      recordAiUsage(owner)
    }

    expect(getAiQuotaStatus(owner)).toMatchObject({
      unlimited: true,
      canUse: true,
      blockedReason: null,
      dailyUsed: 5,
      remaining: null,
      dailyLimit: null,
      hourlyLimit: null,
    })
    // Owner requests are not deducted from the global budget other users share.
    expect(getAiQuotaStatus(regular).globalRemaining).toBe(9)
  })

  it('treats the built-in owner email as a power user unless the allowlist overrides it', () => {
    expect(
      getAiQuotaStatus({ id: 'user-owner-default', email: 'faizalandri04@gmail.com' }).unlimited
    ).toBe(true)
    expect(getAiQuotaStatus({ id: 'user-other', email: 'other@example.com' }).unlimited).toBe(false)

    process.env.AI_POWER_USER_EMAILS = ''
    expect(
      getAiQuotaStatus({ id: 'user-owner-disabled', email: 'faizalandri04@gmail.com' }).unlimited
    ).toBe(false)
  })
})
