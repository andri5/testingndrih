import {
  canMutateBugs,
  canMutateEnvironments,
  canMutateQa,
  ENV_ACCESS_ROLES,
  QA_WRITER_ROLES,
} from '../roles.js'

describe('role access matrix', () => {
  it('QA writers are ADMIN, LEAD, USER', () => {
    expect(QA_WRITER_ROLES).toEqual(['ADMIN', 'LEAD', 'USER'])
    expect(canMutateQa('ADMIN')).toBe(true)
    expect(canMutateQa('LEAD')).toBe(true)
    expect(canMutateQa('USER')).toBe(true)
    expect(canMutateQa('VIEWER')).toBe(false)
  })

  it('bugs follow QA writer capability', () => {
    expect(canMutateBugs('USER')).toBe(true)
    expect(canMutateBugs('VIEWER')).toBe(false)
  })

  it('environments are ADMIN + LEAD only', () => {
    expect(ENV_ACCESS_ROLES).toEqual(['ADMIN', 'LEAD'])
    expect(canMutateEnvironments('ADMIN')).toBe(true)
    expect(canMutateEnvironments('LEAD')).toBe(true)
    expect(canMutateEnvironments('USER')).toBe(false)
    expect(canMutateEnvironments('VIEWER')).toBe(false)
  })
})
