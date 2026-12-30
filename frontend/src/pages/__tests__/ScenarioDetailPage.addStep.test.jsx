import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ScenarioDetailPage from '../ScenarioDetailPage.jsx'
import { scenarioAPI, executionAPI, recorderAPI } from '../../services/api'

// The page wires a lot of heavy children (step list, dnd, attachments, uploads). This suite only
// guards the CR3 affordance the page itself renders, so the children are stubbed to keep it fast.
vi.mock('../../components/Layout', () => ({ default: ({ children }) => <div>{children}</div> }))
vi.mock('../../components/TestStepList', () => ({
  default: ({ steps }) => (
    <ol data-testid="step-list">
      {steps.map((step) => (
        <li key={step.id}>{step.description}</li>
      ))}
    </ol>
  ),
}))
vi.mock('../../components/ExportFormatButton', () => ({
  default: ({ children, onClick, disabled }) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
}))
vi.mock('../../components/RichTextField', () => ({ default: () => <textarea /> }))
vi.mock('../../components/RichTextView', () => ({ default: () => <div /> }))
vi.mock('../../components/CaseAttachmentsPanel', () => ({ default: () => null }))
vi.mock('../../components/AttachmentPreviewModal', () => ({ default: () => null }))
vi.mock('../../components/CaseRunsPanel', () => ({ default: () => null }))
vi.mock('../../components/CaseHistoryPanel', () => ({ default: () => null }))
vi.mock('../../components/ShareRunModal', () => ({ default: () => null }))
vi.mock('../../components/ManualRunPanel', () => ({ default: () => null }))
vi.mock('../../components/BrowserSelector', () => ({ default: () => null }))
vi.mock('../../components/StepErrorDetail', () => ({ default: () => null }))
vi.mock('../../components/StepResultCard', () => ({
  default: () => null,
  StepResultsSummary: () => null,
}))
vi.mock('../../components/TargetKindBanner', () => ({
  default: () => null,
  defaultTargetKindLabels: {},
}))
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }))
vi.mock('../../store/folderStore', () => ({
  useFolderStore: {
    getState: () => ({ setSelectedKey: vi.fn(), expandMany: vi.fn() }),
  },
}))
vi.mock('../../services/api', () => ({
  scenarioAPI: {
    getById: vi.fn(),
    getSteps: vi.fn(),
    listAttachments: vi.fn(),
    update: vi.fn(),
    updateStep: vi.fn(),
    createStep: vi.fn(),
    deleteStep: vi.fn(),
    bulkDeleteSteps: vi.fn(),
    reorderSteps: vi.fn(),
    batchUpdateSteps: vi.fn(),
    uploadAttachments: vi.fn(),
    deleteAttachment: vi.fn(),
  },
  executionAPI: {
    getHistory: vi.fn(),
    getActiveManualRun: vi.fn(),
    getDetails: vi.fn(),
    startManualRun: vi.fn(),
    cancelManualRun: vi.fn(),
    executeScenario: vi.fn(),
  },
  recorderAPI: {
    status: vi.fn(),
    targetInfo: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
    save: vi.fn(),
    receiveStep: vi.fn(),
    receiveClientStep: vi.fn(),
  },
  agentAPI: {
    getJob: vi.fn(),
    listJobs: vi.fn(),
    queue: vi.fn(),
    cancelJob: vi.fn(),
  },
}))

const SCENARIO = {
  id: 'sc-1',
  name: 'Checkout flow',
  scenarioCode: 'DEMO-00001',
  url: '',
  description: '',
  folder: null,
  folderId: null,
  ownerId: 'u-1',
}

const STEPS = [
  { id: 'st-1', stepNumber: 1, type: 'NAVIGATE', description: 'Buka halaman checkout' },
  { id: 'st-2', stepNumber: 2, type: 'CLICK', description: 'Klik tombol Bayar' },
  { id: 'st-3', stepNumber: 3, type: 'ASSERTION', description: 'Pastikan halaman sukses terbuka' },
]

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/scenarios/sc-1']}>
      <Routes>
        <Route path="/scenarios/:id" element={<ScenarioDetailPage />} />
      </Routes>
    </MemoryRouter>
  )
}

/** The full-width dashed button the page renders right under the step list (CR3). */
function bottomAddStepButton() {
  return screen
    .getAllByRole('button', { name: /Tambah Step/i })
    .find((btn) => btn.className.includes('border-dashed'))
}

/** The floating pill for small screens (CR3), addressed by its aria-label. */
function floatingAddStepButton() {
  return screen.getByLabelText('Tambah Step')
}

describe('ScenarioDetailPage add-step buttons (CR3)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    scenarioAPI.getById.mockResolvedValue({ data: { scenario: SCENARIO } })
    scenarioAPI.getSteps.mockResolvedValue({ data: { steps: STEPS } })
    scenarioAPI.listAttachments.mockResolvedValue({ data: { attachments: [] } })
    executionAPI.getHistory.mockResolvedValue({ data: { total: 0, executions: [] } })
    executionAPI.getActiveManualRun.mockResolvedValue({ data: { execution: null } })
    recorderAPI.status.mockResolvedValue({ data: { status: 'idle', steps: [] } })
  })

  it('renders a full-width add-step button right after the step list', async () => {
    renderPage()

    const list = await screen.findByTestId('step-list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(3)

    const bottomButton = bottomAddStepButton()
    expect(bottomButton).toBeTruthy()
    expect(bottomButton).toHaveTextContent('Tambah Step')
    // ...and it sits below the list, so long lists do not need a scroll back to the top
    expect(
      list.compareDocumentPosition(bottomButton) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('keeps a separate floating add-step pill for small screens', async () => {
    renderPage()
    await screen.findByTestId('step-list')

    const floating = floatingAddStepButton()
    expect(floating).toHaveClass('sm:hidden')
    expect(floating).toHaveClass('fixed')
    expect(floating).toHaveTextContent('Tambah Step')
    expect(floating).not.toBe(bottomAddStepButton())
  })

  it('opens the step form from the bottom button and hides both quick-add triggers', async () => {
    renderPage()
    await screen.findByTestId('step-list')

    fireEvent.click(bottomAddStepButton())

    const dialog = await screen.findByRole('dialog', { name: 'Tambah Step Baru' })
    // Toolbar, bottom and floating triggers all disappear while the form is open
    expect(screen.queryAllByRole('button', { name: /Tambah Step/i })).toHaveLength(0)
    expect(within(dialog).getByRole('button', { name: 'Simpan Step' })).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Batal' }))
    expect(await screen.findByTestId('step-list')).toBeInTheDocument()
    expect(bottomAddStepButton()).toBeTruthy()
    expect(floatingAddStepButton()).toBeInTheDocument()
  })

  it('opens the step form from the floating pill as well', async () => {
    renderPage()
    await screen.findByTestId('step-list')

    fireEvent.click(floatingAddStepButton())

    const dialog = await screen.findByRole('dialog', { name: 'Tambah Step Baru' })
    expect(within(dialog).getByRole('button', { name: 'Simpan Step' })).toBeInTheDocument()
  })
})
