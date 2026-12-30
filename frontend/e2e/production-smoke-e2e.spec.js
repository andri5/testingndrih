/**
 * Lightweight smoke tests against live production (no auth required).
 */

import { test, expect } from '@playwright/test'
import { probeProductionHealth, gotoWithRetry, sleep } from './helpers/productionProbe.js'

const isProductionRun = !!process.env.PLAYWRIGHT_BASE_URL
const baseURL = (process.env.PLAYWRIGHT_BASE_URL || '').replace(/\/$/, '')

/** GET an API path with a couple of retries — prod can blip right after a deploy. */
async function apiGetWithRetry(request, path, attempts = 3) {
  let lastError
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await request.get(`${baseURL}${path}`, { timeout: 20000 })
      if (res.status() < 500) return res
      lastError = new Error(`${path} returned HTTP ${res.status()}`)
    } catch (error) {
      lastError = error
    }
    if (i < attempts - 1) await sleep(2000)
  }
  throw lastError
}

test.describe('Production Smoke', () => {
  test.skip(!isProductionRun, 'Set PLAYWRIGHT_BASE_URL to run production smoke tests')

  test.describe.configure({ mode: 'serial' })

  let inMaintenance = false

  test.beforeAll(async ({ request }) => {
    const result = await probeProductionHealth(request, baseURL)
    expect(
      result.ok,
      'Production /health did not respond after extended retries (deploy or outage)'
    ).toBe(true)
    inMaintenance = result.maintenance
  })

  test('health endpoint responds', async ({ request }) => {
    const result = await probeProductionHealth(request, baseURL)
    expect(result.ok).toBe(true)
    if (result.maintenance) {
      expect(result.body.status).toBe('maintenance')
    } else {
      expect(result.body.status).toBe('ok')
      expect(result.body.environment, 'Deployed app must run with NODE_ENV=production').toBe(
        'production'
      )
      expect(typeof result.body.uptime, '/health uptime must be a number').toBe('number')
      expect(result.body.uptime).toBeGreaterThan(0)
      const healthTime = Date.parse(result.body.timestamp)
      expect(Number.isFinite(healthTime), '/health timestamp must be ISO-8601').toBe(true)
      expect(
        Math.abs(Date.now() - healthTime),
        'VPS clock drifts more than 15 minutes from the runner clock'
      ).toBeLessThan(15 * 60 * 1000)
    }
  })

  test('public config API responds with JSON', async ({ request }) => {
    const res = await apiGetWithRetry(request, '/api/config/public')
    expect(res.status()).toBe(200)
    expect(res.headers()['content-type']).toContain('application/json')
    const body = await res.json()
    expect(body).toHaveProperty('turnstileSiteKey')
    expect(typeof body.turnstileSiteKey).toBe('string')
  })

  test('API rejects unauthenticated access with JSON 401', async ({ request }) => {
    const res = await apiGetWithRetry(request, '/api/auth/me')
    expect(res.status()).toBe(401)
    expect(res.headers()['content-type']).toContain('application/json')
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(typeof body.message).toBe('string')
  })

  test.describe('browser smoke', () => {
    test.beforeEach(async ({ page }, testInfo) => {
      testInfo.skip(inMaintenance, 'Production in maintenance — browser smoke skipped')

      // Stub /health so ServerHealthMonitor does not redirect during navigation tests.
      await page.addInitScript(() => {
        const originalFetch = window.fetch.bind(window)
        window.fetch = async (input, init) => {
          const url = typeof input === 'string' ? input : input.url
          if (url.includes('/health')) {
            return new Response(JSON.stringify({ status: 'ok' }), {
              status: 200,
              headers: { 'Content-Type': 'application/json' },
            })
          }
          return originalFetch(input, init)
        }
      })
    })

    test('login page loads in browser', async ({ page }) => {
      await gotoWithRetry(page, '/login')
      await expect(page.getByRole('heading', { name: 'Test Sambil Ngopi' })).toBeVisible({ timeout: 20000 })
      await expect(page.locator('input[type="email"]')).toBeVisible()
      await expect(page.locator('input[type="password"]')).toBeVisible()
      await expect(page.locator('button[type="submit"]')).toBeVisible()
    })

    test('unauthenticated dashboard redirects to login', async ({ page }) => {
      await gotoWithRetry(page, '/dashboard')
      await expect(page).toHaveURL(/\/login/, { timeout: 25000 })
      await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15000 })
    })
  })
})
