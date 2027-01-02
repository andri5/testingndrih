import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import TaskBoard from '../TaskBoard.jsx'
import { groupTasksByStatus } from '../../../utils/taskBoard.js'

const parentTask = {
  id: 't1',
  number: 1,
  projectNumber: 1,
  title: 'Rilis checkout',
  status: 'IN_PROGRESS',
  priority: 'HIGH',
  position: 0,
  tags: [],
  createdAt: '2026-12-01T00:00:00Z',
  project: { key: 'APP' },
  subtasks: [
    {
      id: 's1',
      projectNumber: 11,
      title: 'Update skema pembayaran',
      status: 'DONE',
      position: 0,
      createdAt: '2026-12-02T00:00:00Z',
    },
    {
      id: 's2',
      projectNumber: 12,
      title: 'Regression tombol bayar',
      status: 'TODO',
      position: 1,
      createdAt: '2026-12-03T00:00:00Z',
    },
  ],
}

const columns = groupTasksByStatus([parentTask])
const counts = { BACKLOG: 0, TODO: 0, IN_PROGRESS: 1, IN_REVIEW: 0, DONE: 0 }

function renderBoard(props = {}) {
  return render(
    <TaskBoard
      columns={columns}
      counts={counts}
      canWrite
      onMove={vi.fn()}
      onAddToColumn={vi.fn()}
      {...props}
    />
  )
}

describe('TaskBoard sub-tasks', () => {
  it('shows the progress chip on the parent card and expands into the child rows', () => {
    const onOpenTask = vi.fn()
    renderBoard({ onOpenTask })

    const chip = screen.getByRole('button', { name: 'Sub-task 1/2' })
    expect(chip).toHaveAttribute('aria-expanded', 'false')
    // Child cards never get their own column slot
    expect(screen.queryByText('Update skema pembayaran')).toBeNull()

    fireEvent.click(chip)
    expect(screen.getByText('Update skema pembayaran')).toBeInTheDocument()
    expect(screen.getByText('Regression tombol bayar')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Buka sub-task Update skema pembayaran' }))
    expect(onOpenTask).toHaveBeenCalledWith(expect.objectContaining({ id: 's1' }))
  })

  it('lets a writer start a sub-task straight from the card', () => {
    const onAddSubtask = vi.fn()
    renderBoard({ onAddSubtask })

    fireEvent.click(screen.getByRole('button', { name: 'Tambah sub-task untuk Rilis checkout' }))
    expect(onAddSubtask).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }))
  })

  it('keeps the progress chip but hides the sub-task shortcut for a viewer', () => {
    renderBoard({ canWrite: false })

    expect(screen.getByRole('button', { name: 'Sub-task 1/2' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Tambah sub-task/ })).toBeNull()
  })
})
