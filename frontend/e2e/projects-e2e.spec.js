/**
 * E2E — Projects + Task board (Kanban per project, linked to cases & bugs).
 * Uses mocked API so pages can be tested without a running backend.
 */

import { test, expect } from '@playwright/test'

const mockUser = {
  id: 'user-1',
  email: 'admin@testingndrih.local',
  name: 'Admin',
  role: 'ADMIN',
}
const mockToken = 'mock-jwt-token-projects-e2e'

const project = {
  id: 'project-1',
  key: 'APP',
  name: 'Mobile App',
  color: '#0F766E',
  isArchived: false,
}

function setupAuth(page) {
  return page.addInitScript(({ token, user }) => {
    localStorage.setItem('authToken', token)
    localStorage.setItem('user', JSON.stringify(user))
  }, { token: mockToken, user: mockUser })
}

function mockProjectApis(page) {
  const tasks = [
    {
      id: 'task-1',
      number: 1,
      title: 'Update skenario checkout',
      description: null,
      status: 'TODO',
      priority: 'HIGH',
      position: -1,
      tags: [],
      dueDate: null,
      archivedAt: null,
      createdAt: new Date().toISOString(),
      project: { id: 'project-1', key: 'APP', name: 'Mobile App' },
      assignee: null,
      scenario: null,
      issue: null,
    },
  ]

  const countsOf = (list) => ({
    BACKLOG: 0,
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    DONE: 0,
    ...list.reduce((acc, t) => ({ ...acc, [t.status]: (acc[t.status] || 0) + 1 }), {}),
  })

  return page.route('**/api/**', async (route) => {
    const url = route.request().url()
    const pathname = new URL(url).pathname
    const method = route.request().method()

    if (pathname === '/api/auth/me') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ user: mockUser }),
      })
    }

    if (pathname === '/api/tasks/assignees') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, assignees: [] }),
      })
    }

    if (pathname === '/api/tasks/mine') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          tasks,
          total: tasks.length,
          counts: countsOf(tasks),
        }),
      })
    }

    if (pathname === '/api/scenarios') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, scenarios: [], pagination: { total: 0 } }),
      })
    }

    if (pathname === '/api/issues') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, issues: [] }),
      })
    }

    if (pathname === '/api/projects' && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          projects: [{ ...project, taskCounts: countsOf(tasks), totalTasks: tasks.length }],
        }),
      })
    }

    const taskListMatch = pathname.match(/^\/api\/projects\/([^/]+)\/tasks$/)
    if (taskListMatch) {
      if (method === 'POST') {
        const body = route.request().postDataJSON() || {}
        const task = {
          id: `task-${tasks.length + 1}`,
          number: tasks.length + 1,
          title: body.title || '',
          description: body.description || null,
          status: body.status || 'TODO',
          priority: body.priority || 'MEDIUM',
          position: -(tasks.length + 1),
          tags: [],
          dueDate: body.dueDate || null,
          archivedAt: null,
          createdAt: new Date().toISOString(),
          project: { id: 'project-1', key: 'APP', name: 'Mobile App' },
          assignee: null,
          scenario: null,
          issue: null,
        }
        tasks.unshift(task)
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, task }),
        })
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          project: { id: project.id, key: project.key, name: project.name },
          tasks,
          total: tasks.length,
          counts: countsOf(tasks),
          archivedCount: 0,
        }),
      })
    }

    const projectMatch = pathname.match(/^\/api\/projects\/([^/]+)$/)
    if (projectMatch) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, project }),
      })
    }

    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({}) })
  })
}

test.describe('Projects E2E', () => {
  test.beforeEach(async ({ page }) => {
    await setupAuth(page)
    await mockProjectApis(page)
  })

  test('Projects list renders cards and opens a kanban board', async ({ page }) => {
    await page.goto('/projects')
    await expect(page.locator('h1').filter({ hasText: /Projects/i })).toBeVisible()
    await expect(page.getByText('Mobile App', { exact: true })).toBeVisible()

    await page.getByText('Mobile App', { exact: true }).click()
    await expect(page).toHaveURL(/\/projects\/project-1$/)

    // Board columns render with their labels and the seeded task card.
    await expect(page.getByRole('heading', { name: 'Backlog' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'To Do' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'In Progress' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'In Review' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Done' })).toBeVisible()
    await expect(page.getByText('Update skenario checkout')).toBeVisible()
  })

  test('creates a task from the board and it appears in To Do', async ({ page }) => {
    await page.goto('/projects/project-1')
    await expect(page.getByText('Update skenario checkout')).toBeVisible()

    await page.getByRole('button', { name: /Task baru/i }).click()
    const form = page.locator('form').first()
    await expect(form.getByRole('heading', { name: /Task baru/i })).toBeVisible({
      timeout: 10000,
    })

    await form.locator('input').first().fill('E2E task baru')
    await form.getByRole('button', { name: /Simpan task/i }).click()

    await expect(page.getByText('E2E task baru')).toBeVisible()
  })

  test('My Tasks board shows tasks assigned across projects', async ({ page }) => {
    await page.goto('/projects/my-tasks')
    await expect(page.locator('h1').filter({ hasText: /My Tasks/i })).toBeVisible()
    await expect(page.getByText('Update skenario checkout')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'To Do' })).toBeVisible()
  })
})

