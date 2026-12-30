import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import GlobalSearch from '../GlobalSearch.jsx'
import { searchAPI } from '../../services/api'
import { useFolderStore } from '../../store/folderStore'
import { useAppI18nStore } from '../../store/appI18nStore'

vi.mock('../../services/api', () => ({
  searchAPI: { global: vi.fn() },
  scenarioFolderAPI: { list: vi.fn() },
}))

function makeGroups(overrides = {}) {
  return {
    scenarios: {
      total: 1,
      items: [
        { id: 'sc-1', name: 'Login flow', scenarioCode: 'DEMO-00001', folderName: 'Auth' },
      ],
    },
    issues: {
      total: 1,
      items: [
        {
          id: 'is-1',
          number: 7,
          title: 'Login 500',
          severity: 'HIGH',
          status: 'OPEN',
          archivedAt: null,
        },
      ],
    },
    testRuns: { total: 1, items: [{ id: 'run-1', title: 'Login regression', itemCount: 4 }] },
    folders: { total: 1, items: [{ id: 'f-1', name: 'Login module', caseCount: 3 }] },
    chains: { total: 0, items: [] },
    environments: {
      total: 1,
      items: [{ id: 'env-1', name: 'Staging', baseUrl: 'https://stg.test' }],
    },
    schedules: {
      total: 1,
      items: [
        {
          id: 'sch-1',
          scenarioName: 'Daily login',
          frequency: 'DAILY',
          timeOfDay: '09:00',
          isActive: true,
        },
      ],
    },
    users: { total: 0, items: [] },
    ...overrides,
  }
}

function emptyGroups() {
  const groups = {}
  for (const key of [
    'scenarios',
    'issues',
    'testRuns',
    'folders',
    'chains',
    'environments',
    'schedules',
    'users',
  ]) {
    groups[key] = { total: 0, items: [] }
  }
  return groups
}

function LocationProbe() {
  const loc = useLocation()
  return <div data-testid="location">{`${loc.pathname}${loc.search}`}</div>
}

function renderPalette() {
  return render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <GlobalSearch />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  )
}

async function openWithQuery(value) {
  fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
  const dialog = await screen.findByRole('dialog', { name: 'Global search' })
  const input = within(dialog).getByRole('searchbox')
  fireEvent.change(input, { target: { value } })
  return { dialog, input }
}

describe('GlobalSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    useAppI18nStore.setState({ lang: 'en' })
    useFolderStore.setState({
      tree: [],
      selectedKey: 'all',
      selectedProjectId: 'all',
      expandedIds: new Set(),
    })
  })

  it('opens with Ctrl+K, shows the idle hint, and closes with Escape', async () => {
    renderPalette()
    expect(screen.queryByRole('dialog', { name: 'Global search' })).not.toBeInTheDocument()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    const dialog = await screen.findByRole('dialog', { name: 'Global search' })
    expect(within(dialog).getByText('Type to search everything')).toBeInTheDocument()
    expect(searchAPI.global).not.toHaveBeenCalled()

    fireEvent.keyDown(within(dialog).getByRole('searchbox'), { key: 'Escape' })
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Global search' })).not.toBeInTheDocument()
    )
  })

  it('debounces typing, groups results, and opens the first case with Enter', async () => {
    searchAPI.global.mockResolvedValue({ data: { query: 'login', total: 6, groups: makeGroups() } })
    renderPalette()
    const { dialog, input } = await openWithQuery('login')

    await waitFor(() => expect(searchAPI.global).toHaveBeenCalledWith('login'))
    expect(searchAPI.global).toHaveBeenCalledTimes(1)
    expect(await within(dialog).findByText('Login flow')).toBeInTheDocument()
    expect(within(dialog).getByText('Cases')).toBeInTheDocument()
    expect(within(dialog).getByText('Bugs')).toBeInTheDocument()
    expect(within(dialog).getByText('DEMO-00001')).toBeInTheDocument()
    expect(within(dialog).getByText('BUG-7')).toBeInTheDocument()
    expect(within(dialog).getByText('4 cases')).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByTestId('location')).toHaveTextContent('/scenarios/sc-1')
  })

  it('navigates to the second result with ArrowDown + Enter', async () => {
    searchAPI.global.mockResolvedValue({ data: { query: 'login', total: 6, groups: makeGroups() } })
    renderPalette()
    const { dialog, input } = await openWithQuery('login')
    await within(dialog).findByText('Login 500')

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByTestId('location')).toHaveTextContent('/issues?issue=is-1')
  })

  it('deep links archived bugs with the archived filter flag', async () => {
    const groups = makeGroups({
      issues: {
        total: 1,
        items: [
          {
            id: 'is-2',
            number: 12,
            title: 'Old login crash',
            severity: 'LOW',
            status: 'CLOSED',
            archivedAt: '2026-01-02T00:00:00.000Z',
          },
        ],
      },
    })
    searchAPI.global.mockResolvedValue({ data: { query: 'BUG-12', total: 1, groups } })
    renderPalette()
    const { dialog } = await openWithQuery('BUG-12')

    expect(await within(dialog).findByText('Archived')).toBeInTheDocument()
    fireEvent.click(within(dialog).getByText('Old login crash'))
    expect(screen.getByTestId('location')).toHaveTextContent('/issues?issue=is-2&archived=archived')
  })

  it('selects the folder in the sidebar store when a folder result is opened', async () => {
    useFolderStore.setState({
      tree: [
        {
          id: 'root-1',
          name: 'Project A',
          children: [{ id: 'f-1', name: 'Login module', children: [] }],
        },
      ],
      expandedIds: new Set(['root-1']),
    })
    searchAPI.global.mockResolvedValue({ data: { query: 'login', total: 1, groups: makeGroups() } })
    renderPalette()
    const { dialog } = await openWithQuery('login')

    fireEvent.click(await within(dialog).findByText('Login module'))
    const state = useFolderStore.getState()
    expect(state.selectedKey).toBe('f-1')
    expect(state.selectedProjectId).toBe('root-1')
    expect(screen.getByTestId('location')).toHaveTextContent('/scenarios')
  })

  it('shows the empty state when nothing matches', async () => {
    searchAPI.global.mockResolvedValue({ data: { query: 'zzz', total: 0, groups: emptyGroups() } })
    renderPalette()
    const { dialog } = await openWithQuery('zzz')

    expect(await within(dialog).findByText('No results')).toBeInTheDocument()
    expect(within(dialog).getByText(/BUG-12/)).toBeInTheDocument()
  })

  it('shows the server error message when the search fails', async () => {
    searchAPI.global.mockRejectedValue({
      response: { data: { message: 'Global search failed' } },
    })
    renderPalette()
    const { dialog } = await openWithQuery('login')

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Global search failed')
  })

  it('uses Indonesian copy when the app language is id', async () => {
    useAppI18nStore.setState({ lang: 'id' })
    renderPalette()

    fireEvent.click(screen.getByRole('button', { name: 'Buka pencarian global' }))
    const dialog = await screen.findByRole('dialog', { name: 'Pencarian global' })
    expect(within(dialog).getByText('Ketik untuk mencari apa saja')).toBeInTheDocument()
  })
})
