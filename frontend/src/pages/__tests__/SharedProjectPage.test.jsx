import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import SharedProjectPage from '../SharedProjectPage.jsx'

const TOKEN = 'tsnproj_abc123'

const LONG_DESCRIPTION =
  'Pastikan tombol Bayar mengirim request ke endpoint pembayaran, lalu tampilkan halaman sukses beserta ringkasan pesanan.'

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function makeTask(overrides = {}) {
  return {
    id: 't1',
    title: 'Checkout task title',
    description: LONG_DESCRIPTION,
    status: 'TODO',
    priority: 'HIGH',
    tags: ['checkout', 'regression'],
    dueDate: '2027-01-15T00:00:00.000Z',
    projectNumber: 3,
    number: 3,
    createdAt: '2026-12-20T03:00:00.000Z',
    project: { key: 'APP' },
    assignee: { name: 'Andri Faizal' },
    scenario: { name: 'Checkout flow' },
    issue: { number: 12, title: 'Tombol bayar mati', status: 'OPEN', severity: 'HIGH' },
    ...overrides,
  }
}

function makePayload(overrides = {}) {
  return {
    success: true,
    share: { id: 'share-1', expiresAt: '2027-01-30T00:00:00.000Z' },
    project: { id: 'p1', key: 'APP', name: 'Aplikasi Belanja' },
    tasks: [makeTask()],
    counts: { BACKLOG: 0, TODO: 1, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 },
    ...overrides,
  }
}

function stubFetch(payload = makePayload()) {
  const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(200, payload)))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/share/projects/${TOKEN}`]}>
      <Routes>
        <Route path="/share/projects/:token" element={<SharedProjectPage />} />
      </Routes>
    </MemoryRouter>
  )
}

describe('SharedProjectPage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the public board and renders the project header + cards', async () => {
    const fetchMock = stubFetch()
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Aplikasi Belanja' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'To Do' })).toBeInTheDocument()
    expect(screen.getByText('APP-3')).toBeInTheDocument()
    expect(screen.getByText('Checkout task title')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(`/api/public/shared-projects/${TOKEN}`)
  })

  it('opens a read-only detail drawer with the full task description when a card is clicked', async () => {
    stubFetch()
    renderPage()

    fireEvent.click(await screen.findByText('Checkout task title'))

    const drawer = await screen.findByRole('dialog', { name: 'Detail task' })
    expect(within(drawer).getByRole('heading', { name: 'Checkout task title' })).toBeInTheDocument()
    expect(within(drawer).getByText(LONG_DESCRIPTION)).toBeInTheDocument()
    // The viewer sees the full field set (status, priority, assignee, due date, tags, links)
    expect(within(drawer).getByText('To Do')).toBeInTheDocument()
    expect(within(drawer).getAllByText('High').length).toBeGreaterThan(0)
    expect(within(drawer).getByText('Andri Faizal')).toBeInTheDocument()
    expect(within(drawer).getByText('Checkout flow')).toBeInTheDocument()
    expect(within(drawer).getByText(/BUG-12/)).toBeInTheDocument()
    expect(within(drawer).getByText('#checkout')).toBeInTheDocument()
    expect(within(drawer).getByText('#regression')).toBeInTheDocument()

    // No editing controls are exposed on the public share page
    expect(within(drawer).queryByRole('button', { name: /Edit/i })).toBeNull()
    expect(within(drawer).queryByRole('button', { name: /Hapus/i })).toBeNull()
  })

  it('closes the detail drawer with Escape', async () => {
    stubFetch()
    renderPage()

    fireEvent.click(await screen.findByText('Checkout task title'))
    expect(await screen.findByRole('dialog', { name: 'Detail task' })).toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Detail task' })).toBeNull()
  })

  it('renders the expired-link message for a gone token (410)', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse(410, {})))
    vi.stubGlobal('fetch', fetchMock)
    renderPage()

    expect(await screen.findByText('This share link has expired')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'To Do' })).toBeNull()
  })
})
