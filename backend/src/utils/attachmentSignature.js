import crypto from 'crypto'

const SIGNED_PREFIXES = ['/api/issue-attachments/', '/api/scenario-attachments/']
const DEFAULT_TTL_SECONDS = 24 * 60 * 60

function getSecret() {
  return (
    process.env.ATTACHMENT_SIGNING_SECRET ||
    process.env.JWT_SECRET ||
    'dev-only-attachment-signing-secret'
  )
}

function getTtlSeconds() {
  const parsed = Number.parseInt(process.env.ATTACHMENT_URL_TTL_SECONDS || '', 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TTL_SECONDS
}

function computeSignature(pathname, exp) {
  return crypto.createHmac('sha256', getSecret()).update(`${pathname}:${exp}`).digest('base64url')
}

export function isSignedAttachmentPath(url) {
  return typeof url === 'string' && SIGNED_PREFIXES.some((prefix) => url.startsWith(prefix))
}

/**
 * Turn a stored attachment path into a short-lived signed URL:
 *   /api/issue-attachments/<issueId>/<file>?exp=<unix>&sig=<hmac>
 * Non-attachment / external URLs are returned untouched.
 */
export function signAttachmentUrl(url, { ttlSeconds } = {}) {
  if (!isSignedAttachmentPath(url)) return url
  const pathname = url.split('?')[0]
  const exp = Math.floor(Date.now() / 1000) + (ttlSeconds || getTtlSeconds())
  const sig = computeSignature(pathname, exp)
  return `${pathname}?exp=${exp}&sig=${sig}`
}

/** Express middleware: serve attachments only when exp + sig are valid. */
export function requireSignedAttachment(req, res, next) {
  const pathname = String(req.originalUrl || req.url || '').split('?')[0]
  const expRaw = req.query?.exp
  const sig = typeof req.query?.sig === 'string' ? req.query.sig : ''
  const exp = typeof expRaw === 'string' ? Number.parseInt(expRaw, 10) : NaN

  if (!Number.isFinite(exp) || !sig) {
    return res
      .status(403)
      .json({ success: false, message: 'Attachment link is not signed' })
  }
  if (exp < Math.floor(Date.now() / 1000)) {
    return res
      .status(403)
      .json({ success: false, message: 'Attachment link expired — reload the page' })
  }

  const expected = computeSignature(pathname, exp)
  const actualBuf = Buffer.from(sig)
  const expectedBuf = Buffer.from(expected)
  const valid =
    actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf)
  if (!valid) {
    return res.status(403).json({ success: false, message: 'Invalid attachment signature' })
  }
  return next()
}
