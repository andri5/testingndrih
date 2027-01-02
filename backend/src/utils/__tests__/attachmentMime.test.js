import { ALLOWED_MIME, isAllowedAttachmentMime, normalizeAttachmentMime } from '../attachmentMime.js'

describe('normalizeAttachmentMime', () => {
  it('keeps a concrete mime type (lower-cased)', () => {
    expect(normalizeAttachmentMime('APPLICATION/PDF', 'laporan.pdf')).toBe('application/pdf')
    expect(
      normalizeAttachmentMime(
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'deck.pptx'
      )
    ).toBe('application/vnd.openxmlformats-officedocument.presentationml.presentation')
  })

  it('maps generic octet-stream uploads from the file extension', () => {
    expect(normalizeAttachmentMime('application/octet-stream', 'laporan.pdf')).toBe(
      'application/pdf'
    )
    expect(normalizeAttachmentMime('application/octet-stream', 'data.xlsx')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
    expect(normalizeAttachmentMime('binary/octet-stream', 'deck.PPTX')).toBe(
      'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    )
    expect(normalizeAttachmentMime('', 'legacy.ppt')).toBe('application/vnd.ms-powerpoint')
  })

  it('returns the raw value when the extension is unknown', () => {
    expect(normalizeAttachmentMime('application/octet-stream', 'notes.txt')).toBe(
      'application/octet-stream'
    )
    expect(normalizeAttachmentMime('application/octet-stream', 'no-extension')).toBe(
      'application/octet-stream'
    )
  })
})

describe('isAllowedAttachmentMime', () => {
  it('accepts images, PDF, Excel and PowerPoint documents', () => {
    expect(isAllowedAttachmentMime('image/png', 'shot.png')).toBe(true)
    expect(isAllowedAttachmentMime('application/pdf', 'laporan.pdf')).toBe(true)
    expect(
      isAllowedAttachmentMime(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'data.xlsx'
      )
    ).toBe(true)
    expect(
      isAllowedAttachmentMime(
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'deck.pptx'
      )
    ).toBe(true)
    expect(isAllowedAttachmentMime('application/msword', 'spec.doc')).toBe(true)
  })

  it('accepts Office files that arrive as application/octet-stream', () => {
    expect(isAllowedAttachmentMime('application/octet-stream', 'data.xlsx')).toBe(true)
    expect(isAllowedAttachmentMime('application/octet-stream', 'deck.pptx')).toBe(true)
    expect(isAllowedAttachmentMime('application/octet-stream', 'laporan.pdf')).toBe(true)
  })

  it('rejects unsupported or dangerous upload types', () => {
    expect(isAllowedAttachmentMime('text/html', 'payload.html')).toBe(false)
    expect(isAllowedAttachmentMime('image/svg+xml', 'logo.svg')).toBe(false)
    expect(isAllowedAttachmentMime('application/octet-stream', 'notes.txt')).toBe(false)
    expect(isAllowedAttachmentMime('', 'no-extension')).toBe(false)
  })

  it('exposes the allow-list for the upload error message', () => {
    expect(ALLOWED_MIME.has('application/pdf')).toBe(true)
    expect(ALLOWED_MIME.has('image/png')).toBe(true)
  })
})
