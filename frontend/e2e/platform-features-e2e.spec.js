/**
 * E2E — Platform features (API Testing, Issues widget, Environments, Visual Regression)
 * Uses mocked API so pages can be tested without a running backend.
 */

import { test, expect } from '@playwright/test'

const mockUser = {
  id: 'user-1',
  email: 'admin@testingndrih.local',
  name: 'Admin',
  role: 'ADMIN',
}
const mockToken = 'mock-jwt-token-platform-e2e'
const mockScenario = {
  id: 'scenario-1',
  scenarioCode: 'DEMO-00001',
  name: 'Demo Scenario',
  url: 'https://example.com',
  folder: { id: 'folder-login', name: 'Login' },
}
const mockScenarios = [
  mockScenario,
  {
    id: 'scenario-2',
    scenarioCode: 'DEMO-00002',
    name: 'Login Invalid',
    url: 'https://example.com/login',
    folder: { id: 'folder-login', name: 'Login' },
  },
  {
    id: 'scenario-3',
    scenarioCode: 'DEMO-00003',
    name: 'Checkout Flow',
    url: 'https://example.com/checkout',
    folder: { id: 'folder-checkout', name: 'Checkout' },
  },
  {
    id: 'scenario-4',
    scenarioCode: null,
    name: 'Unfiled Case',
    url: 'https://example.com/unfiled',
    folder: null,
  },
]
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
)

function setupAuth(page) {
  return page.addInitScript(({ token, user }) => {
    localStorage.setItem('authToken', token)
    localStorage.setItem('user', JSON.stringify(user))
  }, { token: mockToken, user: mockUser })
}

function mockPlatformApis(page) {
  const issues = [
    {
      id: 'issue-1',
      title: 'Step failed: click button',
      status: 'OPEN',
      severity: 'HIGH',
      source: 'AUTO',
      scenarioId: 'scenario-1',
      scenario: { name: 'Demo Scenario' },
      stepNumber: 2,
      createdAt: new Date().toISOString(),
      attachments: [],
    },
    {
      id: 'issue-2',
      number: 2,
      title: 'Login button unresponsive',
      description: 'Sudah diperbaiki oleh developer',
      status: 'RESOLVED',
      severity: 'MEDIUM',
      source: 'MANUAL',
      scenarioId: 'scenario-1',
      scenario: { name: 'Demo Scenario' },
      stepNumber: null,
      resolvedByName: 'Dev E2E',
      resolvedNote: 'Fixed di build 1.2.0',
      resolvedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      attachments: [],
    },
  ]
  // Public share page (no auth) — mutated by POST /resolve so the UI can flip to Solved
  const sharedBug = {
    id: 'issue-shared',
    number: 42,
    title: 'Checkout timeout di halaman pembayaran',
    description: 'Halaman pembayaran tidak pernah selesai loading',
    status: 'OPEN',
    severity: 'HIGH',
    source: 'AUTO',
    stepNumber: 2,
    createdAt: new Date().toISOString(),
    scenario: { name: 'Checkout Flow', url: 'https://example.com/checkout' },
    attachments: [],
    failedSteps: [],
  }
  return page.route('**/api/**', async (route) => {
    const url = route.request().url()
    const method = route.request().method()

    if (url.includes('/api/auth/me')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: mockUser }),
      })
    }

    if (url.includes('/api/executions/stats')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          stats: { total: 5, successRate: 80, passed: 4, failed: 1, averageDuration: 1200 }
        })
      })
    }

    if (url.includes('/api/analytics/summary')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          totalExecutions: 5,
          totalScenarios: 1,
          passRate: 80,
          failedExecutions: 1,
          passedExecutions: 4
        })
      })
    }

    if (url.includes('/api/search/recent')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ scenarios: [mockScenario] })
      })
    }

    if (url.includes('/api/executions') && method === 'GET' && !url.includes('/stats')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ executions: [], total: 0, limit: 20, offset: 0 })
      })
    }

    if (url.includes('/api/scenarios') && method === 'GET' && !url.includes('/steps')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          scenarios: mockScenarios,
          pagination: { total: mockScenarios.length, skip: 0, take: 500 },
        }),
      })
    }

    if (url.includes('/api/api-tests/scenarios/')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ apiTests: [] }) })
    }

    if (url.includes('/api/scheduler')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ schedules: [] })
      })
    }

    if (url.includes('/api/issue-attachments/')) {
      return route.fulfill({ status: 200, contentType: 'image/png', body: TINY_PNG })
    }

    if (url.includes('/api/public/shared-bugs/')) {
      if (method === 'POST' && /\/resolve$/.test(url)) {
        const body = route.request().postDataJSON() || {}
        Object.assign(sharedBug, {
          status: 'RESOLVED',
          resolvedByName: body.developerName || null,
          resolvedNote: body.resolutionNote || null,
          resolvedAt: new Date().toISOString(),
        })
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            message: 'Bug ditandai sudah diperbaiki. Terima kasih!',
            issue: sharedBug,
          }),
        })
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          issue: sharedBug,
          share: { expiresAt: new Date(Date.now() + 86400000).toISOString() },
        }),
      })
    }

    if (url.includes('/api/issues')) {
      const pathname = new URL(url).pathname

      if (method === 'GET' && pathname === '/api/issues/assignees') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            assignees: [{ id: mockUser.id, name: mockUser.name, email: mockUser.email, role: mockUser.role }],
          }),
        })
      }

      if (method === 'POST' && /\/attachments$/.test(pathname)) {
        const issueId = pathname.split('/')[3]
        const target = issues.find((i) => i.id === issueId)
        const attachment = {
          id: `attachment-${issues.length + 1}`,
          originalName: 'case-picker-shot.png',
          mimeType: 'image/png',
          size: TINY_PNG.length,
          url: `/api/issue-attachments/${issueId}/case-picker-shot.png`,
        }
        if (target) target.attachments = [...(target.attachments || []), attachment]
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, attachments: [attachment] }),
        })
      }

      if (method === 'PATCH' && /\/move$/.test(pathname)) {
        const issueId = pathname.split('/')[3]
        const body = route.request().postDataJSON() || {}
        const target = issues.find((i) => i.id === issueId)
        if (target && body.status) target.status = body.status
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, issue: target }),
        })
      }

      if (method === 'PATCH') {
        const issueId = pathname.split('/')[3]
        const body = route.request().postDataJSON() || {}
        const target = issues.find((i) => i.id === issueId)
        if (target && body.status) target.status = body.status
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, issue: target }),
        })
      }

      if (method === 'POST' && pathname === '/api/issues') {
        const body = route.request().postDataJSON() || {}
        const scenario = mockScenarios.find((s) => s.id === body.scenarioId) || null
        const issue = {
          id: `issue-${issues.length + 1}`,
          number: issues.length + 1,
          title: body.title || '',
          description: body.description || '',
          status: body.status || 'OPEN',
          severity: body.severity || 'MEDIUM',
          position: -(issues.length + 1),
          source: 'MANUAL',
          tags: body.tags ? String(body.tags).split(',').map((t) => t.trim()).filter(Boolean) : [],
          assignee: null,
          scenarioId: body.scenarioId || null,
          scenario: scenario ? { id: scenario.id, name: scenario.name } : null,
          stepNumber: body.stepNumber ?? null,
          createdAt: new Date().toISOString(),
          attachments: [],
        }
        issues.unshift(issue)
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, issue }),
        })
      }

      const counts = issues.reduce(
        (acc, item) => ({ ...acc, [item.status]: (acc[item.status] || 0) + 1 }),
        { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 }
      )
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, issues, total: issues.length, counts }),
      })
    }

    if (url.includes('/api/environments')) {
      if (url.includes('/resolved')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ baseUrl: 'https://staging.example.com', apiKey: '***' })
        })
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          environments: [{
            id: 'env-1',
            name: 'Development',
            description: 'Local dev',
            baseUrl: 'http://localhost:3001',
            isDefault: true,
            _count: { variables: 2 }
          }]
        })
      })
    }

    if (url.includes('/api/visual-regression/baselines')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ baselines: [] }) })
    }

    if (url.includes('/api/visual-regression/comparisons')) {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ comparisons: [] }) })
    }

    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) })
  })
}

async function expandToolsMenu(page) {
  // Sidebar starts collapsed (icon rail) on a fresh session; the Tools label is only shown when expanded.
  const expandSidebar = page.getByRole('button', { name: 'Expand sidebar' })
  await expandSidebar.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {})
  if (await expandSidebar.isVisible()) await expandSidebar.click()
  await page.getByRole('button').filter({ hasText: /^Tools$/i }).click()
}

test.describe('Platform Features E2E', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuth(page)
    await mockPlatformApis(page)
  })

  test('API Testing page loads with title and scenario selector', async ({ page }) => {
    await page.goto('/api-testing')
    await expect(page.locator('h1').filter({ hasText: /API Testing/i })).toBeVisible()
    await expect(page.getByText(/Uji endpoint HTTP langsung dari case/i)).toBeVisible()
    await expect(page.locator('select').first()).toBeVisible()
  })

  test('Dashboard shows open issues widget', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.getByText('Open Issues')).toBeVisible({ timeout: 10000 })
    await expect(page.getByText('Step failed: click button')).toBeVisible()
  })

  test('/issues loads the Bugs page with the Jira-style board', async ({ page }) => {
    await page.goto('/issues')
    await expect(page).toHaveURL(/\/issues$/)
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 10000 })
    await expect(page.getByRole('heading', { name: 'Open' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'In Progress' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Resolved' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Closed' })).toBeVisible()
    await expect(page.getByText('Step failed: click button')).toBeVisible()
    // A bug a developer marked Resolved shows up in the Resolved column with the Solved indicator
    await expect(page.getByText('Login button unresponsive')).toBeVisible()
    await expect(page.getByText('✓ Solved').first()).toBeVisible()
  })

  test('Public shared bug page lets a developer mark the bug as Solved', async ({ page }) => {
    await page.goto('/share/bugs/tok-e2e-public')

    // The share link renders the bug without any auth/board chrome
    await expect(
      page.getByRole('heading', { name: 'Checkout timeout di halaman pembayaran' })
    ).toBeVisible({ timeout: 10000 })
    await expect(page.getByText('Checkout Flow').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: /Selesaikan bug ini/i })).toBeVisible()

    await page.getByPlaceholder('mis. Budi Santoso').fill('Dev E2E')
    await page
      .getByPlaceholder('Mis. sudah diperbaiki di branch fix/checkout-timeout')
      .fill('Sudah diperbaiki di branch fix/checkout-timeout')
    await page.getByRole('button', { name: /Tandai Solved/i }).click()

    // The form is replaced by the Solved summary carrying the developer name + note
    await expect(page.getByText('Bug ini sudah ditandai Solved')).toBeVisible()
    await expect(page.getByText('Dev E2E')).toBeVisible()
    await expect(
      page.getByText('Sudah diperbaiki di branch fix/checkout-timeout').first()
    ).toBeVisible()
    await expect(page.getByRole('button', { name: /Tandai Solved/i })).toHaveCount(0)
  })

  test('Bug form Case dropdown searches, groups and links a case', async ({ page }) => {
    await page.goto('/issues')
    await page.getByRole('button', { name: /Buat bug/i }).click()
    const form = page.locator('form').first()
    await expect(form.getByRole('heading', { name: /Catat bug manual/i })).toBeVisible({
      timeout: 10000,
    })

    const trigger = form.locator('button[aria-haspopup="listbox"]').first()
    await expect(trigger).toContainText('Tidak dilink')

    await trigger.click()
    const search = page.locator('input[aria-label="Cari case"]')
    await expect(search).toBeVisible()
    await expect(page.getByText('Login (2)')).toBeVisible()
    await expect(page.getByText('Checkout (1)')).toBeVisible()
    await expect(page.getByText('No folder (1)')).toBeVisible()
    await expect(page.locator('[role="listbox"] [role="option"]')).toHaveCount(5)

    await search.fill('checkout')
    await expect(page.locator('[role="listbox"] li ul [role="option"]')).toHaveCount(1)
    await search.press('Enter')
    await expect(search).toHaveCount(0)
    await expect(trigger).toContainText('DEMO-00003')
    await expect(trigger).toContainText('Checkout Flow')

    await trigger.click()
    await page.locator('[role="listbox"] [role="option"] button').first().click()
    await expect(trigger).toContainText('Tidak dilink')

    await trigger.click()
    await page.keyboard.press('Escape')
    await expect(page.locator('input[aria-label="Cari case"]')).toHaveCount(0)
  })

  test('Manual bug links selected case and stores screenshot attachment', async ({ page }) => {
    await page.goto('/issues')
    await page.getByRole('button', { name: /Buat bug/i }).click()
    const form = page.locator('form').first()
    await expect(form.getByRole('heading', { name: /Catat bug manual/i })).toBeVisible({
      timeout: 10000,
    })

    await form.locator('input[placeholder^="Contoh:"]').fill('E2E bug dengan case')
    await form.locator('textarea').first().fill('Dibuat oleh E2E Playwright')
    // select 0 = Status, select 1 = Severity
    await form.locator('select').nth(1).selectOption('HIGH')
    await form.locator('input[placeholder="Opsional"]').fill('3')
    await form.locator('input[placeholder="checkout, mobile"]').fill('smoke, board')

    const trigger = form.locator('button[aria-haspopup="listbox"]').first()
    await trigger.click()
    await page.locator('input[aria-label="Cari case"]').fill('Demo Scenario')
    await page.locator('[role="listbox"] li ul [role="option"] button').first().click()
    await expect(trigger).toContainText('DEMO-00001')
    await expect(trigger).toContainText('Demo Scenario')

    await form.locator('input[type="file"]').setInputFiles({
      name: 'case-picker-shot.png',
      mimeType: 'image/png',
      buffer: TINY_PNG,
    })

    await form.getByRole('button', { name: /Simpan bug/i }).click()
    await expect(page.getByText('Bug tersimpan')).toBeVisible()
    // Modal closes and the new card lands on the board (Open column) with labels
    await expect(page.getByRole('dialog', { name: 'Buat bug' })).toHaveCount(0)
    await expect(page.getByText('E2E bug dengan case')).toBeVisible()
    await expect(page.getByText('Demo Scenario · Step 3')).toBeVisible()
    await expect(page.getByText('#smoke')).toBeVisible()

    // List view shows the screenshot thumbnail
    await page.getByRole('button', { name: 'List' }).click()
    await expect(page.locator('img[src*="/api/issue-attachments/"]').first()).toBeVisible()
  })

  test('Manual bug without linked case is saved as Tanpa skenario', async ({ page }) => {
    await page.goto('/issues')
    await page.getByRole('button', { name: /Buat bug/i }).click()
    const form = page.locator('form').first()
    await expect(form.getByRole('heading', { name: /Catat bug manual/i })).toBeVisible({
      timeout: 10000,
    })

    await form.locator('input[placeholder^="Contoh:"]').fill('E2E bug tanpa case')
    await form.getByRole('button', { name: /Simpan bug/i }).click()
    await expect(page.getByText('Bug tersimpan')).toBeVisible()
    await expect(page.getByText('E2E bug tanpa case')).toBeVisible()
    await expect(page.getByText('Tanpa skenario').first()).toBeVisible()
  })

  test('Environments page loads with environment card', async ({ page }) => {
    await page.goto('/environments')
    await expect(page.locator('h1').filter({ hasText: /^Environments$/i })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Development' })).toBeVisible()
    await expect(page.getByText(/{{variableName}}/i)).toBeVisible()
  })

  test('Visual Regression page loads with action buttons', async ({ page }) => {
    await page.goto('/visual-regression')
    await expect(page.locator('h1').filter({ hasText: /Visual Regression/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /Capture Baselines/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /Run Visual Test/i })).toBeVisible()
  })

  test('Sidebar Tools navigation reaches admin platform pages', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 10000 })

    await expandToolsMenu(page)
    await page.getByRole('menuitem', { name: /^API Testing$/i }).click()
    await expect(page).toHaveURL(/\/api-testing/)

    await expandToolsMenu(page)
    await page.getByRole('menuitem', { name: /^Visual Regression$/i }).click()
    await expect(page).toHaveURL(/\/visual-regression/)
  })

  test('Admin Tools menu reaches scheduler page', async ({ page }) => {
    await page.goto('/dashboard')
    await expandToolsMenu(page)
    await page.getByRole('menuitem', { name: /^Scheduler$/i }).click()
    await expect(page).toHaveURL(/\/scheduler/)
    await expect(page.locator('h1').filter({ hasText: /Test Scheduler/i })).toBeVisible()
  })
})
