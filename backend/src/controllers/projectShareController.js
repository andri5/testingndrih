import * as projectShareService from '../services/projectShareService.js'

function resolveAppBase(req) {
  const envBase = (process.env.FRONTEND_URL || process.env.APP_URL || '').trim()
  if (envBase) return envBase.replace(/\/$/, '')
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https'
  const host = req.get('x-forwarded-host') || req.get('host')
  return host ? `${proto}://${host}` : ''
}

export const projectShareController = {
  /** POST /api/projects/:projectId/share */
  async create(req, res) {
    try {
      const result = await projectShareService.createProjectShare(
        req.user.id,
        req.params.projectId,
        { expiresInDays: req.body?.expiresInDays },
        resolveAppBase(req)
      )
      res.status(201).json({
        success: true,
        message: 'Share link created. Copy it now — the full token is shown only once.',
        ...result,
      })
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message })
    }
  },

  /** GET /api/projects/:projectId/shares */
  async list(req, res) {
    try {
      const shares = await projectShareService.listProjectShares(req.user.id, req.params.projectId)
      res.json({ success: true, shares })
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message })
    }
  },

  /** DELETE /api/projects/:projectId/shares/:shareId */
  async revoke(req, res) {
    try {
      const share = await projectShareService.revokeProjectShare(
        req.user.id,
        req.params.projectId,
        req.params.shareId
      )
      res.json({ success: true, share })
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message })
    }
  },

  /** GET /api/public/shared-projects/:token */
  async publicGet(req, res) {
    try {
      const data = await projectShareService.getPublicSharedProject(req.params.token)
      res.json({ success: true, ...data })
    } catch (err) {
      res.status(err.status || 400).json({ success: false, message: err.message })
    }
  },
}
