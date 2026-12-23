import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import ScenarioBoard from '../ScenarioBoard.jsx'
import { groupScenarios } from '../../../utils/caseBoard.js'

const folderOptions = [{ id: 'f-login', label: 'Login' }]

const scenarios = [
  {
    id: 'c1',
    scenarioCode: 'DEMO-00001',
    name: 'Login sukses dengan kredensial valid',
    priority: 'HIGH',
    caseType: 'Functional',
    polarity: 'POSITIVE',
    tags: ['login', 'smoke'],
    folderId: 'f-login',
    owner: { id: 'u1', name: 'Andri Faizal' },
    stepCount: 4,
    lastResult: { status: 'FAILED' },
    userId: 'u1',
  },
  {
    id: 'c2',
    scenarioCode: 'DEMO-00002',
    name: 'Checkout dengan kartu kadaluarsa',
    priority: 'LOW',
    caseType: 'Regression',
    polarity: 'NEGATIVE',
    tags: [],
    folderId: null,
    owner: null,
    stepCount: 2,
    lastResult: null,
    userId: 'u2',
  },
]

describe('ScenarioBoard', () => {
  it('renders priority columns with counts and card details', () => {
    render(
      <ScenarioBoard
        columns={groupScenarios(scenarios, 'priority')}
        groupBy="priority"
        dragEnabled
        canDrag={() => true}
        folderLabelFor={(s) => (s.folderId ? 'Login' : null)}
        onMove={vi.fn()}
        onOpenScenario={vi.fn()}
      />
    )

    expect(screen.getByRole('heading', { name: 'Critical' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'High' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Medium' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Low' })).toBeInTheDocument()

    expect(screen.getByText('DEMO-00001')).toBeInTheDocument()
    expect(screen.getByText('Login sukses dengan kredensial valid')).toBeInTheDocument()
    expect(screen.getByText('Functional')).toBeInTheDocument()
    expect(screen.getByText('Failed')).toBeInTheDocument()
    expect(screen.getByText('#login')).toBeInTheDocument()
    expect(screen.getByText('Andri Faizal')).toBeInTheDocument()
    expect(screen.getByText('Tanpa PIC')).toBeInTheDocument()

    // Empty columns show the empty state (Critical + Medium), High/Low hold one case each
    expect(screen.getAllByText('Belum ada case')).toHaveLength(2)
    expect(screen.getAllByTitle('0 case')).toHaveLength(2)
    expect(screen.getAllByTitle('1 case')).toHaveLength(2)
  })

  it('opens the case detail panel on card click and toggles favorite', () => {
    const onOpenScenario = vi.fn()
    const onToggleFavorite = vi.fn()
    render(
      <ScenarioBoard
        columns={groupScenarios(scenarios, 'priority')}
        groupBy="priority"
        dragEnabled
        canDrag={() => true}
        onMove={vi.fn()}
        onOpenScenario={onOpenScenario}
        onToggleFavorite={onToggleFavorite}
      />
    )

    fireEvent.click(screen.getByText('Login sukses dengan kredensial valid'))
    expect(onOpenScenario).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }))

    fireEvent.click(screen.getAllByLabelText('Tandai favorit')[0])
    expect(onToggleFavorite).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1' }))
  })

  it('groups by case type and by folder (Tanpa folder last)', () => {
    const { rerender } = render(
      <ScenarioBoard
        columns={groupScenarios(scenarios, 'caseType')}
        groupBy="caseType"
        dragEnabled={false}
        onMove={vi.fn()}
      />
    )
    expect(screen.getByRole('heading', { name: 'Functional' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Regression' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Smoke' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Other' })).toBeInTheDocument()

    rerender(
      <ScenarioBoard
        columns={groupScenarios(scenarios, 'folder', folderOptions)}
        groupBy="folder"
        dragEnabled={false}
        onMove={vi.fn()}
      />
    )
    const headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(headings).toEqual(['Login', 'Tanpa folder'])
  })
})
