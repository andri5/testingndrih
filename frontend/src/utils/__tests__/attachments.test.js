import { describe, expect, it } from 'vitest'
import {
  ATTACHMENT_ACCEPT,
  attachmentIconMeta,
  attachmentKind,
  formatFileSize,
  isImageMime,
} from '../attachments.js'

describe('attachment helpers', () => {
  it('detects document kinds from the mime type or the filename extension', () => {
    expect(attachmentKind('application/pdf', 'laporan.pdf')).toBe('pdf')
    expect(attachmentKind('application/octet-stream', 'laporan.pdf')).toBe('pdf')
    expect(
      attachmentKind(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'data.xlsx'
      )
    ).toBe('excel')
    expect(attachmentKind('application/octet-stream', 'data.xls')).toBe('excel')
    expect(
      attachmentKind(
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'deck.pptx'
      )
    ).toBe('ppt')
    expect(attachmentKind('application/octet-stream', 'deck.ppt')).toBe('ppt')
    expect(attachmentKind('application/msword', 'spec.doc')).toBe('word')
    expect(attachmentKind('image/png', 'shot.png')).toBe('image')
    expect(attachmentKind('', 'unknown.bin')).toBe('file')
  })

  it('labels each document kind and picks an icon', () => {
    expect(attachmentIconMeta('application/pdf', 'a.pdf').label).toBe('PDF')
    expect(attachmentIconMeta('', 'deck.pptx').label).toBe('PPT')
    expect(attachmentIconMeta('', 'data.xlsx').label).toBe('Excel')
    expect(attachmentIconMeta('', 'spec.docx').label).toBe('Word')
    expect(attachmentIconMeta('', 'a.pdf').Icon).toBeTruthy()
  })

  it('accepts PDF/Excel/PowerPoint in the file picker', () => {
    expect(ATTACHMENT_ACCEPT).toContain('application/pdf')
    expect(ATTACHMENT_ACCEPT).toContain('.pdf')
    expect(ATTACHMENT_ACCEPT).toContain('.xlsx')
    expect(ATTACHMENT_ACCEPT).toContain('text/csv')
    expect(ATTACHMENT_ACCEPT).toContain('.csv')
    expect(ATTACHMENT_ACCEPT).toContain('.pptx')
    expect(ATTACHMENT_ACCEPT).toContain(
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    )
  })

  it('formats file sizes', () => {
    expect(formatFileSize(0)).toBe('0 B')
    expect(formatFileSize(2048)).toBe('2.0 KB')
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB')
    expect(formatFileSize(null)).toBe('')
  })

  it('detects images', () => {
    expect(isImageMime('image/png')).toBe(true)
    expect(isImageMime('application/pdf')).toBe(false)
    expect(isImageMime(null)).toBe(false)
  })
})
