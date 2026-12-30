import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import AddToProjectModal from '../AddToProjectModal.jsx'
import { projectAPI, taskAPI } from '../../../services/api'

vi.mock('../../../services/api', () => ({
  projectAPI: { list: vi.fn() },
  taskAPI: { create: vi.fn() },
}))

describe('AddToProjectModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('lists projects, pre-fills the title and creates a linked task', async () => {
    projectAPI.list.mockResolvedValue({
      data: { projects: [{ id: 'project-1', key: 'APP', name: 'Mobile App', isArchived: false }] },
    })
    taskAPI.create.mockResolvedValue({ data: { task: { id: 'task-1' } } })
    const onCreated = vi.fn()
    const onClose = vi.fn()

    render(
      <AddToProjectModal
        open
        issue={{ id: 'issue-1', title: 'Login button broken' }}
        onCreated={onCreated}
        onClose={onClose}
      />
    )

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Mobile App (APP)' })).toBeInTheDocument()
    })

    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'project-1' } })

    const titleInput = screen.getByRole('textbox')
    expect(titleInput).toHaveValue('Login button broken')
    fireEvent.change(titleInput, { target: { value: 'Fix login' } })

    fireEvent.click(screen.getByRole('button', { name: /Tambahkan ke board/i }))

    await waitFor(() => {
      expect(taskAPI.create).toHaveBeenCalledWith(
        'project-1',
        expect.objectContaining({
          title: 'Fix login',
          issueId: 'issue-1',
          status: 'TODO',
          priority: 'MEDIUM',
        })
      )
    })
    expect(onCreated).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('pre-fills from a scenario and shows no project options until loaded', async () => {
    projectAPI.list.mockResolvedValue({ data: { projects: [] } })

    render(
      <AddToProjectModal
        open
        scenario={{ id: 'scenario-1', name: 'Checkout Flow' }}
        onCreated={vi.fn()}
        onClose={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByRole('textbox')).toHaveValue('Checkout Flow')
    })
    expect(screen.getByText(/Belum ada proyek/i)).toBeInTheDocument()
  })
})
