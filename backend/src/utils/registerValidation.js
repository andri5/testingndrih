export const NAME_MAX_LENGTH = 30

const NAME_PATTERN = /^[a-zA-Z0-9\s]+$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EMAIL_MAX_LENGTH = 254

export function validateRegistrationName(name) {
  const trimmed = (name || '').trim()
  if (!trimmed) {
    return 'Full name is required'
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    return `Full name must be at most ${NAME_MAX_LENGTH} characters`
  }
  if (!NAME_PATTERN.test(trimmed)) {
    return 'Full name may only contain letters, numbers, and spaces'
  }
  return null
}

export function validateRegistrationEmail(email) {
  const trimmed = (email || '').trim()
  if (!trimmed) {
    return 'Email is required'
  }
  if (!trimmed.includes('@')) {
    return 'Email must contain @ (example: user@email.com)'
  }
  if (trimmed.length > EMAIL_MAX_LENGTH) {
    return `Email must be at most ${EMAIL_MAX_LENGTH} characters`
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return 'Email format is invalid (example: user@email.com)'
  }
  return null
}
