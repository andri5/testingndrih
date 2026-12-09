export const NAME_MAX_LENGTH = 30

/** @typedef {'personName'|'email'|'title'|'shortCode'|'description'|'url'|'number'|'password'|'selector'|'jsonish'|'search'} FieldKind */

/**
 * Shared field rules for max length + charset across the app.
 * @type {Record<FieldKind, { max: number, pattern?: RegExp, filter?: RegExp, inputMode?: string, message: string }>}
 */
export const FIELD_RULES = {
  personName: {
    max: NAME_MAX_LENGTH,
    pattern: /^[a-zA-Z0-9\s]+$/,
    filter: /[^a-zA-Z0-9\s]/g,
    inputMode: 'text',
    message: 'Name may only contain letters, numbers, and spaces',
  },
  email: {
    max: 254,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    inputMode: 'email',
    message: 'Email format is invalid (example: user@email.com)',
  },
  title: {
    max: 120,
    // Length-only: case/bug titles often include : , ! ? / & — SQLi guard covers injection.
    inputMode: 'text',
    message: 'Title must be at most 120 characters',
  },
  shortCode: {
    max: 64,
    pattern: /^[a-zA-Z0-9_]+$/,
    filter: /[^a-zA-Z0-9_]/g,
    inputMode: 'text',
    message: 'Code may only contain letters, numbers, and underscore',
  },
  description: {
    max: 2000,
    inputMode: 'text',
    message: 'Description is too long',
  },
  url: {
    max: 2048,
    inputMode: 'url',
    message: 'URL is invalid or too long',
  },
  number: {
    max: 10,
    pattern: /^\d+$/,
    filter: /\D/g,
    inputMode: 'numeric',
    message: 'Only digits are allowed',
  },
  password: {
    max: 64,
    inputMode: 'text',
    message: 'Password must be at most 64 characters',
  },
  selector: {
    max: 4000,
    inputMode: 'text',
    message: 'Value is too long',
  },
  jsonish: {
    max: 4000,
    inputMode: 'text',
    message: 'Value is too long',
  },
  search: {
    max: 120,
    inputMode: 'search',
    message: 'Search query is too long',
  },
}

const NAME_PATTERN = FIELD_RULES.personName.pattern
const EMAIL_PATTERN = FIELD_RULES.email.pattern

export function getFieldRule(kind) {
  return FIELD_RULES[kind] || null
}

export function enforceMaxLength(value, kind) {
  const rule = getFieldRule(kind)
  if (!rule || value == null) return value ?? ''
  const str = String(value)
  return str.length > rule.max ? str.slice(0, rule.max) : str
}

/** Strip illegal characters while typing (personName, title, shortCode, number). */
export function filterCharset(kind, value) {
  const rule = getFieldRule(kind)
  if (!rule?.filter || value == null) return value ?? ''
  return String(value).replace(rule.filter, '')
}

/**
 * Sanitize + clamp for controlled inputs.
 * @param {FieldKind} kind
 * @param {string} value
 */
export function sanitizeFieldInput(kind, value) {
  return enforceMaxLength(filterCharset(kind, value), kind)
}

/**
 * @param {FieldKind} kind
 * @param {unknown} value
 * @param {{ required?: boolean, requiredMessage?: string, label?: string }} [opts]
 * @returns {string|null} error message or null
 */
export function validateField(kind, value, opts = {}) {
  const rule = getFieldRule(kind)
  if (!rule) return null

  const raw = value == null ? '' : String(value)
  const trimmed = kind === 'password' || kind === 'selector' || kind === 'jsonish' ? raw : raw.trim()
  const label = opts.label || kind

  if (opts.required && !trimmed) {
    return opts.requiredMessage || `${label} is required`
  }
  if (!trimmed) return null

  if (trimmed.length > rule.max) {
    return `${label} must be at most ${rule.max} characters`
  }

  if (kind === 'email') {
    if (!trimmed.includes('@')) return 'Email must contain @ (example: user@email.com)'
    if (!EMAIL_PATTERN.test(trimmed)) return rule.message
    return null
  }

  if (kind === 'url') {
    // Allow relative paths and absolute URLs; reject spaces
    if (/\s/.test(trimmed)) return 'URL must not contain spaces'
    return null
  }

  if (rule.pattern && !rule.pattern.test(trimmed)) {
    return rule.message
  }

  return null
}

/**
 * @param {Array<{ kind: FieldKind, value: unknown, required?: boolean, label?: string, key?: string }>} fields
 * @returns {{ key?: string, message: string }|null}
 */
export function validateFormFields(fields = []) {
  for (const field of fields) {
    const message = validateField(field.kind, field.value, {
      required: field.required,
      label: field.label,
    })
    if (message) return { key: field.key || field.label || field.kind, message }
  }
  return null
}

export function validateFullName(name, messages) {
  const trimmed = (name || '').trim()
  if (!trimmed) {
    return messages.nameRequired
  }
  if (trimmed.length > NAME_MAX_LENGTH) {
    return messages.nameMaxLength
  }
  if (!NAME_PATTERN.test(trimmed)) {
    return messages.nameAlphabetOnly || FIELD_RULES.personName.message
  }
  return null
}

export function validateEmail(email, messages) {
  const trimmed = (email || '').trim()
  if (!trimmed) {
    return messages.emailRequired
  }
  if (!trimmed.includes('@')) {
    return messages.emailMissingAt
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return messages.emailInvalid
  }
  if (trimmed.length > FIELD_RULES.email.max) {
    return messages.emailInvalid || `Email must be at most ${FIELD_RULES.email.max} characters`
  }
  return null
}
