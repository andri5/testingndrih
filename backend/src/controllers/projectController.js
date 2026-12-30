import * as projectService from '../services/projectService.js'

export async function listHandler(req, res, next) {
  try {
    const includeArchived = req.query.archived === 'true' || req.query.archived === 'all'
    const projects = await projectService.listProjects(req.user.id, { includeArchived })
    res.json({ success: true, projects })
  } catch (error) {
    next(error)
  }
}

export async function getHandler(req, res, next) {
  try {
    const project = await projectService.getProject(req.user.id, req.params.projectId)
    res.json({ success: true, project })
  } catch (error) {
    next(error)
  }
}

export async function createHandler(req, res, next) {
  try {
    const project = await projectService.createProject(req.user.id, req.body || {})
    res.status(201).json({ success: true, project })
  } catch (error) {
    next(error)
  }
}

export async function updateHandler(req, res, next) {
  try {
    const project = await projectService.updateProject(
      req.user.id,
      req.params.projectId,
      req.body || {}
    )
    res.json({ success: true, project })
  } catch (error) {
    next(error)
  }
}

export async function deleteHandler(req, res, next) {
  try {
    const result = await projectService.deleteProject(req.user.id, req.params.projectId)
    res.json({ success: true, ...result })
  } catch (error) {
    next(error)
  }
}
