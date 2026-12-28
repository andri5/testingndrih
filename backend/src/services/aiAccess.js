/**
 * AI access tiers.
 *
 * Power users (owner accounts) are exempt from AI quotas and get the advanced guide prompt.
 * Configure the allowlist with AI_POWER_USER_EMAILS (comma separated, case-insensitive).
 * When the variable is not set at all, DEFAULT_POWER_USER_EMAILS applies; set it to an
 * empty value (AI_POWER_USER_EMAILS=) to disable every power user.
 */

const DEFAULT_POWER_USER_EMAILS = ['faizalandri04@gmail.com']

export function getPowerUserEmails() {
  const raw = process.env.AI_POWER_USER_EMAILS
  const list = raw === undefined ? DEFAULT_POWER_USER_EMAILS : raw.split(',')
  return list.map((email) => email.trim().toLowerCase()).filter(Boolean)
}

/** Accepts a user object ({ id, email }) or an email string; ids alone are never power users. */
export function isAiPowerUser(user) {
  const email = typeof user === 'string' ? user : user?.email
  if (!email) return false
  return getPowerUserEmails().includes(String(email).trim().toLowerCase())
}

/** Quota helpers accept either a user object or a bare user id (legacy callers). */
export function normalizeAiUser(userOrId) {
  if (typeof userOrId === 'string') return { id: userOrId, email: null }
  return userOrId || {}
}
