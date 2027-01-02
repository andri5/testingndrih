import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import SharedBugPage from '../SharedBugPage.jsx'

const TOKEN = 'tok-abc123'
const NAME_KEY = 'sharedBug.developerName'

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}

function makeIssue(overrides = {}) {
  return {
    id: 'is-1',
    number: 12,
    title: 'Tombol bayar mati',
    description: 'Klik Bayar tidak ada respons sama sekali',
    status: 'OPEN',
    severity: 'HIGH',
    source: 'MANUAL',
    stepNumber: 2,
    createdAt: '2026-12-20T03:00:00.000Z',
    scenario: { name: 'Checkout flow', url: 'https://shop.test/checkout' },
    attachments: [],
    failedSteps: [],
    ...overrides,
  }
}

/** Routes GET (page load) and POST /resolve (mark solved) to separate handlers. */
function stubFetch({ load, resolve } = {}) {
  const fetchMock = vi.fn((url, options = {}) => {
    if (String(url).endsWith('/resolve')) {
      return Promise.resolve(resolve ? resolve(options) : jsonResponse(500, {}))
    }
    return Promise.resolve(load ? load() : jsonResponse(200, { issue: makeIssue(), share: null }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={[`/share/bugs/${TOKEN}`]}>
      <Routes>
        <Route path="/share/bugs/:token" element={<SharedBugPage />} />
      </Routes>
    </MemoryRouter>
  )
}

function submitForm() {
  fireEvent.submit(screen.getByRole('button', { name: /Tandai Solved/i }).closest('form'))
}

describe('SharedBugPage', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('loads the public shared bug and renders the resolve form', async () => {
    const fetchMock = stubFetch()
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Tombol bayar mati' })).toBeInTheDocument()
    expect(screen.getByText('Klik Bayar tidak ada respons sama sekali')).toBeInTheDocument()
    expect(screen.getByText('Checkout flow')).toBeInTheDocument()
    expect(screen.getByText('#2')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Selesaikan bug ini/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Tandai Solved/i })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(`/api/public/shared-bugs/${TOKEN}`)
  })

  it('rejects a developer name shorter than 2 characters without calling the API', async () => {
    const fetchMock = stubFetch()
    renderPage()

    const input = await screen.findByPlaceholderText('mis. Budi Santoso')
    fireEvent.change(input, { target: { value: 'A' } })
    submitForm()

    expect(await screen.findByText('Nama developer minimal 2 karakter')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })


  it('POSTs name + note to /resolve and flips the page into the Solved state', async () => {
    const fetchMock = stubFetch({
      resolve: () =>
        jsonResponse(200, {
          message: 'Mantap, ditandai solved',
          issue: {
            status: 'RESOLVED',
            resolvedByName: 'Budi Santoso',
            resolvedNote: 'Sudah diperbaiki di branch fix/checkout-timeout',
            resolvedAt: '2026-12-30T04:00:00.000Z',
          },
        }),
    })
    renderPage()

    fireEvent.change(await screen.findByPlaceholderText('mis. Budi Santoso'), {
      target: { value: '  Budi Santoso  ' },
    })
    fireEvent.change(
      screen.getByPlaceholderText('Mis. sudah diperbaiki di branch fix/checkout-timeout'),
      { target: { value: ' Sudah diperbaiki di branch fix/checkout-timeout ' } }
    )
    submitForm()

    expect(await screen.findByText('Bug ini sudah ditandai Solved')).toBeInTheDocument()
    expect(screen.getByText('Budi Santoso')).toBeInTheDocument()
    expect(screen.getByText('Sudah diperbaiki di branch fix/checkout-timeout')).toBeInTheDocument()
    expect(screen.getByText('Mantap, ditandai solved')).toBeInTheDocument()
    // The form is replaced once the bug is marked solved
    expect(screen.queryByRole('button', { name: /Tandai Solved/i })).not.toBeInTheDocument()

    const resolveCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/resolve'))
    expect(resolveCall[0]).toBe(`/api/public/shared-bugs/${TOKEN}/resolve`)
    expect(resolveCall[1].method).toBe('POST')
    expect(JSON.parse(resolveCall[1].body)).toEqual({
      developerName: 'Budi Santoso',
      resolutionNote: 'Sudah diperbaiki di branch fix/checkout-timeout',
    })
    // Name is remembered for the next bug the developer opens
    expect(localStorage.getItem(NAME_KEY)).toBe('Budi Santoso')
  })

  it('shows the server message when the bug was already closed by QA (409)', async () => {
    stubFetch({ resolve: () => jsonResponse(409, {}) })
    renderPage()

    fireEvent.change(await screen.findByPlaceholderText('mis. Budi Santoso'), {
      target: { value: 'Budi Santoso' },
    })
    submitForm()

    expect(await screen.findByText('Bug ini sudah ditutup oleh QA')).toBeInTheDocument()
    // Still editable so the developer can retry against a fresh link
    expect(screen.getByRole('button', { name: /Tandai Solved/i })).toBeInTheDocument()
  })

  it('shows the expired-link message when the share token is gone (410)', async () => {
    stubFetch({ load: () => jsonResponse(410, {}) })
    renderPage()

    expect(await screen.findByText('This share link has expired')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Selesaikan bug ini/i })).not.toBeInTheDocument()
  })

  it('renders a read-only notice instead of the form for a CLOSED bug', async () => {
    stubFetch({ load: () => jsonResponse(200, { issue: makeIssue({ status: 'CLOSED' }) }) })
    renderPage()

    expect(await screen.findByText('Bug ini sudah ditutup oleh QA')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Selesaikan bug ini/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tandai Solved/i })).not.toBeInTheDocument()
  })

  it('renders document attachments with view + download actions', async () => {
    const pdf = {
      id: 'a1',
      originalName: 'laporan.pdf',
      mimeType: 'application/pdf',
      size: 2048,
      url: '/api/issue-attachments/is-1/laporan.pdf?exp=1&sig=abc',
    }
    stubFetch({
      load: () => jsonResponse(200, { issue: makeIssue({ attachments: [pdf] }), share: null }),
    })
    renderPage()

    expect(await screen.findByText('laporan.pdf')).toBeInTheDocument()

    const download = screen.getByRole('link', { name: 'Unduh laporan.pdf' })
    expect(download).toHaveAttribute('href', pdf.url)
    expect(download).toHaveAttribute('download', 'laporan.pdf')

    fireEvent.click(screen.getByRole('button', { name: 'Lihat laporan.pdf' }))
    const preview = await screen.findByRole('dialog', { name: 'laporan.pdf' })
    expect(preview.querySelector('iframe')).toHaveAttribute('src', pdf.url)
  })

  it('remembers the developer name from localStorage', async () => {
    localStorage.setItem(NAME_KEY, 'Sari Dewi')
    const fetchMock = stubFetch()
    renderPage()

    await waitFor(() =>
      expect(screen.getByPlaceholderText('mis. Budi Santoso')).toHaveValue('Sari Dewi')
    )
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
