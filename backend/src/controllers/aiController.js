import {
  isAiEnabled,
  getAiModelName,
  explainFailure,
  suggestLocator,
  chatGuide,
  CHAT_MAX_MESSAGE,
  CHAT_MAX_MESSAGE_POWER,
} from '../services/aiService.js'
import {
  assertAiQuota,
  recordAiUsage,
  getAiQuotaStatus,
  markProviderCooldown,
} from '../services/aiUsageService.js'
import { isAiPowerUser } from '../services/aiAccess.js'
import { checkChatPolicy, policyRefusalMessage } from '../services/aiSafety.js'

// `user` is req.user ({ id, email, role }) so power-user accounts (aiAccess.js) are detected.
async function withAiQuota(user, fn) {
  assertAiQuota(user)
  try {
    const result = await fn()
    recordAiUsage(user)
    return result
  } catch (error) {
    if (error.status === 429 || error.code === 'AI_PROVIDER_RATE_LIMIT') {
      markProviderCooldown(90_000)
    }
    throw error
  }
}

export async function aiStatusHandler(req, res) {
  const quota = getAiQuotaStatus(req.user)
  res.json({
    success: true,
    enabled: isAiEnabled(),
    model: getAiModelName(),
    quota,
  })
}

export async function chatHandler(req, res, next) {
  try {
    const { message, history, lang, page } = req.body || {}
    const text = typeof message === 'string' ? message.trim() : ''
    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'message is required',
      })
    }
    const power = isAiPowerUser(req.user)
    const maxMessage = power ? CHAT_MAX_MESSAGE_POWER : CHAT_MAX_MESSAGE
    if (text.length > maxMessage) {
      return res.status(400).json({
        success: false,
        message: `message must be at most ${maxMessage} characters`,
      })
    }

    // Guardrail: adult/SARA content and attempts to extract confidential data never reach the provider.
    const policy = checkChatPolicy(text)
    if (!policy.allowed) {
      return res.json({
        success: true,
        blocked: true,
        reply: policyRefusalMessage(policy.category, lang),
        quota: getAiQuotaStatus(req.user),
      })
    }

    const result = await withAiQuota(req.user, () =>
      chatGuide({ message: text, history, lang, page, power })
    )
    res.json({ success: true, reply: result.reply, quota: getAiQuotaStatus(req.user) })
  } catch (error) {
    next(error)
  }
}

export async function explainFailureHandler(req, res, next) {
  try {
    const { errorDetail } = req.body
    if (!errorDetail?.message && !errorDetail?.step) {
      return res.status(400).json({
        success: false,
        message: 'errorDetail with message or step is required',
      })
    }
    const insight = await withAiQuota(req.user, () => explainFailure(errorDetail))
    res.json({ success: true, insight, quota: getAiQuotaStatus(req.user) })
  } catch (error) {
    next(error)
  }
}

export async function suggestLocatorHandler(req, res, next) {
  try {
    const { step, page, failedSelector, locatorSuggestions, message } = req.body
    if (!step && !failedSelector) {
      return res.status(400).json({
        success: false,
        message: 'step or failedSelector is required',
      })
    }
    const result = await withAiQuota(req.user, () =>
      suggestLocator({
        step,
        page,
        failedSelector: failedSelector || step?.selector,
        locatorSuggestions,
        message,
      })
    )
    res.json({ success: true, ...result, quota: getAiQuotaStatus(req.user) })
  } catch (error) {
    next(error)
  }
}
