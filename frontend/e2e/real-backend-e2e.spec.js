/**
 * Real-backend E2E — full stack (Postgres + backend + Vite dev proxy), no API mocks.
 * Runs in the nightly workflow or manually: set E2E_REAL_BACKEND=1.
 * Requires a seeded user (default: admin@testingndrih.local / AdminPass123!).
 */
import { test, expect } from '@playwright/test'

const ENABLED = process.env.E2E_REAL_BACKEND === '1'
const EMAIL = process.env.E2E_EMAIL || 'admin@testingndrih.local'
const PASSWORD = process.env.E2E_PASSWORD || 'AdminPass123!'
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
)

test.describe('Real-backend E2E', () => {
  test.skip(!ENABLED, 'Set E2E_REAL_BACKEND=1 to run against a real backend')
  test.describe.configure({ mode: 'serial' })
  test.setTimeout(90000)

  test('login, create bug linked to a case with screenshot, and protect attachment URL', async ({
    page,
  }) => {
    const title = `E2E nightly bug ${Date.now()}`

    // 1. Login against the real API
    await page.goto('/login', { waitUntil: 'domcontentloaded' })
    await page.fill('input[type="email"]', EMAIL)
    await page.fill('input[type="password"]', PASSWORD)
    await Promise.all([
      page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 25000 }),
      page.click('button[type="submit"]'),
    ])

    // 2. Create a manual bug linked to a seeded case + screenshot attachment
    await page.goto('/issues', { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: /Buat bug/i }).click()
    const form = page.locator('form').first()
    await expect(form.getByRole('heading', { name: /Catat bug manual/i })).toBeVisible({
      timeout: 15000,
    })

    await form.locator('input[placeholder^="Contoh:"]').fill(title)
    await form.locator('textarea').first().fill('Dibuat oleh E2E nightly (real backend)')

    const trigger = form.locator('button[aria-haspopup="listbox"]').first()
    await trigger.click()
    await page.locator('input[aria-label="Cari case"]').fill('Login Form')
    const option = page.locator('[role="listbox"] li ul [role="option"] button').first()
    await expect(option).toContainText('Login Form Test - HerokuApp')
    await option.click()
    await expect(trigger).toContainText('Login Form Test - HerokuApp')

    await form.locator('input[type="file"]').setInputFiles({
      name: 'nightly-shot.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    })

    await form.getByRole('button', { name: /Simpan bug/i }).click()
    await expect(page.getByText('Bug tersimpan')).toBeVisible({ timeout: 20000 })
    await expect(page.getByText(title)).toBeVisible()
    await expect(page.getByText(/Login Form Test - HerokuApp/).first()).toBeVisible()

    // 3. Screenshot thumbnail loads via a signed attachment URL (List view shows thumbs)
    await page.getByRole('button', { name: 'List' }).click()
    const thumb = page.locator('img[src*="/api/issue-attachments/"]').first()
    await expect(thumb).toBeVisible({ timeout: 10000 })
    await expect
      .poll(async () => thumb.evaluate((el) => el.naturalWidth > 0), { timeout: 10000 })
      .toBe(true)

    const signedSrc = await thumb.getAttribute('src')
    expect(signedSrc).toMatch(/[?&]exp=\d+&sig=[A-Za-z0-9_-]+/)

    // 4. Signed URL works; unsigned / tampered URLs are rejected
    const statuses = await page.evaluate(async (url) => {
      const signed = await fetch(url)
      const unsigned = await fetch(url.split('?')[0])
      const tampered = await fetch(url.replace(/sig=.*/, 'sig=invalid'))
      return { signed: signed.status, unsigned: unsigned.status, tampered: tampered.status }
    }, signedSrc)
    expect(statuses.signed).toBe(200)
    expect(statuses.unsigned).toBe(403)
    expect(statuses.tampered).toBe(403)
  })
})
