import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import TaskAttachmentsSection from '../TaskAttachmentsSection.jsx'

const pdf = {
  id: 'a1',
  originalName: 'laporan.pdf',
  mimeType: 'application/pdf',
  size: 2048,
  url: '/api/task-attachments/t1/laporan.pdf?exp=1&sig=a',
  source: 'Task',
  deletable: true,
}

const pptx = {
  id: 'a2',
  originalName: 'deck.pptx',
  mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  size: 4096,
  url: '/api/issue-attachments/i1/deck.pptx?exp=1&sig=b',
  source: 'Bug BUG-12',
}

describe('TaskAttachmentsSection', () => {
  it('lists every document with its source and keeps the original filename on download', () => {
    render(<TaskAttachmentsSection attachments={[pdf, pptx]} />)

    expect(screen.getByRole('heading', { name: 'Lampiran (2)' })).toBeInTheDocument()
    expect(screen.getByText('laporan.pdf')).toBeInTheDocument()
    expect(screen.getByText(/Bug BUG-12/)).toBeInTheDocument()

    const download = screen.getByRole('link', { name: 'Unduh laporan.pdf' })
    expect(download).toHaveAttribute('href', pdf.url)
    expect(download).toHaveAttribute('download', 'laporan.pdf')
  })

  it('opens the preview modal with an inline PDF frame', () => {
    render(<TaskAttachmentsSection attachments={[pdf]} />)

    fireEvent.click(screen.getByRole('button', { name: 'Lihat laporan.pdf' }))
    const preview = screen.getByRole('dialog', { name: 'laporan.pdf' })
    expect(preview.querySelector('iframe')).toHaveAttribute('src', pdf.url)
  })

  it('only offers delete on task-owned files when a handler is provided', () => {
    const onDelete = vi.fn()
    render(<TaskAttachmentsSection attachments={[pdf, pptx]} onDelete={onDelete} />)

    fireEvent.click(screen.getByRole('button', { name: 'Hapus laporan.pdf' }))
    expect(onDelete).toHaveBeenCalledWith('a1')
    // Linked bug/case documents stay read-only
    expect(screen.queryByRole('button', { name: 'Hapus deck.pptx' })).toBeNull()
  })

  it('hands picked files to onUpload', () => {
    const onUpload = vi.fn()
    render(<TaskAttachmentsSection attachments={[]} onUpload={onUpload} />)

    expect(screen.getByText('Belum ada lampiran.')).toBeInTheDocument()
    const file = new File(['x'], 'baru.pdf', { type: 'application/pdf' })
    fireEvent.change(screen.getByLabelText('Tambah lampiran'), { target: { files: [file] } })
    expect(onUpload).toHaveBeenCalledWith([file])
  })
})
