import {
  signAttachmentUrl,
  requireSignedAttachment,
  isSignedAttachmentPath,
} from '../attachmentSignature'

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code
      return this
    },
    json(payload) {
      this.body = payload
      return this
    },
  }
}

function runMiddleware(url) {
  const [pathname, query = ''] = url.split('?')
  const req = {
    originalUrl: url,
    url,
    query: Object.fromEntries(new URLSearchParams(query).entries()),
  }
  const res = mockRes()
  let passed = false
  requireSignedAttachment(req, res, () => {
    passed = true
  })
  return { passed, res, pathname }
}

describe('attachmentSignature', () => {
  const originalSecret = process.env.ATTACHMENT_SIGNING_SECRET
  const base = '/api/issue-attachments/issue-1/shot.png'

  beforeAll(() => {
    process.env.ATTACHMENT_SIGNING_SECRET = 'test-attachment-secret'
  })

  afterAll(() => {
    if (originalSecret === undefined) delete process.env.ATTACHMENT_SIGNING_SECRET
    else process.env.ATTACHMENT_SIGNING_SECRET = originalSecret
  })

  it('signs attachment paths with exp and sig query params', () => {
    const signed = signAttachmentUrl(base, { ttlSeconds: 60 })
    expect(signed.startsWith(`${base}?exp=`)).toBe(true)
    expect(signed).toMatch(/[?&]sig=[A-Za-z0-9_-]+/)
  })

  it('leaves non-attachment / external URLs untouched', () => {
    expect(signAttachmentUrl('https://example.com/a.png')).toBe('https://example.com/a.png')
    expect(signAttachmentUrl('/api/screenshots/x.png')).toBe('/api/screenshots/x.png')
    expect(signAttachmentUrl(null)).toBeNull()
    expect(isSignedAttachmentPath('https://example.com/a.png')).toBe(false)
  })

  it('accepts a valid signature for issue and scenario attachments', () => {
    const issueSigned = signAttachmentUrl(base, { ttlSeconds: 300 })
    expect(runMiddleware(issueSigned).passed).toBe(true)

    const scenarioSigned = signAttachmentUrl('/api/scenario-attachments/sc-1/spec.pdf', {
      ttlSeconds: 300,
    })
    expect(runMiddleware(scenarioSigned).passed).toBe(true)
  })

  it('rejects unsigned, tampered, invalid and expired links with 403', () => {
    const unsigned = runMiddleware(base)
    expect(unsigned.passed).toBe(false)
    expect(unsigned.res.statusCode).toBe(403)

    const signed = signAttachmentUrl(base, { ttlSeconds: 300 })
    const tamperedPath = runMiddleware(signed.replace('shot.png', 'other.png'))
    expect(tamperedPath.passed).toBe(false)
    expect(tamperedPath.res.statusCode).toBe(403)

    const badSig = runMiddleware(signed.replace(/sig=.*/, 'sig=invalid'))
    expect(badSig.passed).toBe(false)
    expect(badSig.res.statusCode).toBe(403)

    const expired = runMiddleware(`${base}?exp=1&sig=whatever`)
    expect(expired.passed).toBe(false)
    expect(expired.res.statusCode).toBe(403)
  })
})
