import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import IssueBoard from '../IssueBoard.jsx'
import { groupIssuesByStatus } from '../../../utils/issueBoard.js'

const issues = [
  {
    id: 'o1',
    number: 1,
    title: 'Tombol bayar mati',
    status: 'OPEN',
    severity: 'HIGH',
    position: 0,
    source: 'MANUAL',
    tags: ['checkout'],
    createdAt: '2026-12-01T00:00:00Z',
    attachments: [],
    assignee: { id: 'u1', name: 'Andri Faizal' },
  },
  {
    id: 'p1',
    number: 2,
    title: 'Login gagal di Safari',
    status: 'IN_PROGRESS',
    severity: 'CRITICAL',
    position: 0,
    source: 'AUTO',
    tags: [],
    createdAt: '2026-12-02T00:00:00Z',
    attachments: [],
  },
]

const columns = groupIssuesByStatus(issues)
const counts = { OPEN: 1, IN_PROGRESS: 1, CLOSED: 0 }

describe('IssueBoard', () => {
  it('renders one column per status with its cards, key and labels', () => {
    render(
      <IssueBoard
        columns={columns}
        counts={counts}
        canWrite
        onMove={vi.fn()}
        onOpenIssue={vi.fn()}
        onAddToColumn={vi.fn()}
      />
    )

    expect(screen.getByRole('heading', { name: 'Open' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'In Progress' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Closed' })).toBeInTheDocument()

    expect(screen.getByText('BUG-1')).toBeInTheDocument()
    expect(screen.getByText('BUG-2')).toBeInTheDocument()
    expect(screen.getByText('Tombol bayar mati')).toBeInTheDocument()
    expect(screen.getByText('Login gagal di Safari')).toBeInTheDocument()
    expect(screen.getByText('#checkout')).toBeInTheDocument()
    expect(screen.getByText('Andri Faizal')).toBeInTheDocument()

    // Column counters come from the server counts (title="<n> bug")
    expect(screen.getAllByTitle('1 bug')).toHaveLength(2)
    expect(screen.getByTitle('0 bug')).toHaveTextContent('0')
    // Only the empty Closed column shows the empty state
    expect(screen.getAllByText('Belum ada bug')).toHaveLength(1)
  })

  it('marks archived bugs with an Arsip badge', () => {
    const archived = [
      {
        id: 'c1',
        number: 3,
        title: 'Bug lama sudah ditutup',
        status: 'CLOSED',
        severity: 'LOW',
        position: 0,
        source: 'MANUAL',
        tags: [],
        archivedAt: '2026-12-20T00:00:00Z',
        createdAt: '2026-12-01T00:00:00Z',
        attachments: [],
      },
    ]
    render(
      <IssueBoard
        columns={groupIssuesByStatus(archived)}
        counts={{ OPEN: 0, IN_PROGRESS: 0, CLOSED: 1 }}
        canWrite
        onMove={vi.fn()}
        onOpenIssue={vi.fn()}
      />
    )

    expect(screen.getByText('Arsip')).toBeInTheDocument()
    expect(screen.getByText('BUG-3')).toBeInTheDocument()
    expect(screen.getByText('Bug lama sudah ditutup')).toBeInTheDocument()
  })

  it('offers quick-add only to writers', () => {
    const { rerender } = render(
      <IssueBoard columns={columns} counts={counts} canWrite onMove={vi.fn()} />
    )
    expect(screen.getByRole('button', { name: 'Tambah bug di Open' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tambah bug di Closed' })).toBeInTheDocument()

    rerender(<IssueBoard columns={columns} counts={counts} canWrite={false} onMove={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Tambah bug di Open' })).toBeNull()
  })
})
