// reportService pulls in playwright + import.meta.url (not CJS-transpilable under jest);
// the status label mapper under test does not need PDF rendering or attachment paths.
jest.mock('../reportService.js', () => ({ reportService: {} }))
jest.mock('../issueAttachmentService.js', () => ({ ISSUE_ATTACHMENTS_DIR: '/tmp/issues' }))

import { issueStatusLabel } from '../testRunExportService.js'

describe('testRunExportService.issueStatusLabel', () => {
  it.each([
    ['OPEN', 'Open'],
    ['IN_PROGRESS', 'In progress'],
    ['RESOLVED', 'Resolved'],
    ['CLOSED', 'Closed'],
  ])('maps %s → %s', (status, expected) => {
    expect(issueStatusLabel(status)).toBe(expected)
  })

  it('is case-insensitive so lowercase db values still get a label', () => {
    expect(issueStatusLabel('resolved')).toBe('Resolved')
  })

  it('falls back to the raw status for unknown values and to "Open" when missing', () => {
    expect(issueStatusLabel('BLOCKED')).toBe('BLOCKED')
    expect(issueStatusLabel(null)).toBe('Open')
    expect(issueStatusLabel(undefined)).toBe('Open')
  })
})
