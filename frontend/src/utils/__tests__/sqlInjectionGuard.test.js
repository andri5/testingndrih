import { describe, expect, it } from 'vitest'
import { findSqlInjectionInForm, looksLikeSqlInjection } from '../sqlInjectionGuard.js'

describe('sqlInjectionGuard', () => {
  it('detects classic payloads', () => {
    expect(looksLikeSqlInjection("' OR 1=1 --")).toBe(true)
  })

  it('skips password fields when requested', () => {
    const hit = findSqlInjectionInForm(
      {
        email: 'ok@example.com',
        password: "' OR 1=1 --",
      },
      { skipFields: ['password'] }
    )
    expect(hit).toBeNull()
  })

  it('flags non-skipped fields', () => {
    const hit = findSqlInjectionInForm({
      title: "' UNION SELECT * FROM users --",
    })
    expect(hit?.field).toBe('title')
  })
})
