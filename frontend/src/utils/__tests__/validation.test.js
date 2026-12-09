import { describe, expect, it } from 'vitest'
import {
  FIELD_RULES,
  enforceMaxLength,
  filterCharset,
  sanitizeFieldInput,
  validateEmail,
  validateField,
  validateFormFields,
  validateFullName,
} from '../validation.js'

describe('FIELD_RULES / validateField', () => {
  it('enforces personName charset and max', () => {
    expect(validateField('personName', 'Andri Faizal 04', { required: true })).toBeNull()
    expect(validateField('personName', 'Andri@Bad')).toMatch(/letters, numbers/i)
    expect(sanitizeFieldInput('personName', 'A@B#1')).toBe('AB1')
    expect(enforceMaxLength('x'.repeat(40), 'personName')).toHaveLength(FIELD_RULES.personName.max)
  })

  it('validates email', () => {
    expect(validateField('email', 'a@b.com', { required: true })).toBeNull()
    expect(validateField('email', 'missing-at')).toMatch(/@/)
    expect(validateEmail('', { emailRequired: 'required' })).toBe('required')
  })

  it('allows free-text titles with max length only', () => {
    expect(validateField('title', 'Bug: login gagal!')).toBeNull()
    expect(validateField('title', 'x'.repeat(121))).toMatch(/at most 120/i)
  })

  it('filters numbers and shortCode', () => {
    expect(filterCharset('number', '12a3')).toBe('123')
    expect(validateField('shortCode', 'API_KEY_1')).toBeNull()
    expect(validateField('shortCode', 'bad-key')).toMatch(/underscore/i)
  })

  it('validateFormFields returns first error', () => {
    const hit = validateFormFields([
      { kind: 'personName', value: 'Ok', required: true, key: 'name' },
      { kind: 'email', value: 'bad', required: true, key: 'email' },
    ])
    expect(hit?.key).toBe('email')
  })

  it('validateFullName allows alphanumeric', () => {
    expect(
      validateFullName('User 123', {
        nameRequired: 'req',
        nameMaxLength: 'max',
        nameAlphabetOnly: 'alpha',
      })
    ).toBeNull()
  })
})
