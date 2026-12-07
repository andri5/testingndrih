import {
  ALL_MENU_KEYS,
  DEFAULT_USER_MENU_KEYS,
  HIDDEN_MENU_KEYS,
  resolveUserMenuKeys,
  validateMenuKeys,
} from '../menuPermissions.js'

const VISIBLE_MENU_KEYS = ALL_MENU_KEYS.filter((key) => !HIDDEN_MENU_KEYS.includes(key))

describe('menuPermissions', () => {
  it('resolves all visible menus for admin (hidden menus excluded)', () => {
    expect(resolveUserMenuKeys({ role: 'ADMIN' })).toEqual(VISIBLE_MENU_KEYS)
  })

  it('uses defaults when user has no assigned menus', () => {
    expect(resolveUserMenuKeys({ role: 'USER', menuPermissions: [] })).toEqual(
      DEFAULT_USER_MENU_KEYS
    )
  })

  it('uses assigned menus for user', () => {
    expect(
      resolveUserMenuKeys({
        role: 'USER',
        menuPermissions: ['dashboard', 'scenarios'],
      })
    ).toEqual(['dashboard', 'scenarios'])
  })

  it('intersects assigned menus with global enabled catalog', () => {
    expect(
      resolveUserMenuKeys(
        {
          role: 'USER',
          menuPermissions: ['dashboard', 'scenarios', 'chains'],
        },
        ['dashboard', 'scenarios']
      )
    ).toEqual(['dashboard', 'scenarios'])
  })

  it('intersects role preset with enabled catalog when user has no assignment', () => {
    expect(
      resolveUserMenuKeys({ role: 'USER', menuPermissions: [] }, [
        'dashboard',
        'chains',
      ])
    ).toEqual(['dashboard'])
  })

  it('uses role preset when provided and no assignment', () => {
    expect(
      resolveUserMenuKeys(
        { role: 'VIEWER', menuPermissions: [] },
        ['dashboard', 'reports', 'analytics', 'issues', 'scenarios'],
        ['dashboard', 'reports', 'analytics', 'issues']
      )
    ).toEqual(['dashboard', 'reports', 'issues'])
  })

  it('validates menu keys', () => {
    expect(validateMenuKeys(['dashboard']).valid).toBe(true)
    expect(validateMenuKeys([]).valid).toBe(false)
    expect(validateMenuKeys(['invalid']).valid).toBe(false)
  })
})
