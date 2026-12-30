import * as taskService from '../services/taskService.js'

export async function listHandler(req, res, next) {
  try {
    const {
      status,
      assigneeId,
      priority,
      q,
      tag,
      sort,
      archived,
      limit = 200,
      offset = 0,
    } = req.query
    const data = await taskService.listTasks(req.user.id, req.params.projectId, {
      status,
      assigneeId,
      priority,
      q,
      tag,
      sort,
      archived,
      limit: parseInt(limit),
      offset: parseInt(offset),
    })
    res.json({ success: true, ...data })
  } catch (error) {
    next(error)
  }
}

export async function getHandler(req, res, next) {
  try {
    const task = await taskService.getTaskById(req.user.id, req.params.taskId)
    res.json({ success: true, task })
  } catch (error) {
    next(error)
  }
}

export async function createHandler(req, res, next) {
  try {
    const task = await taskService.createTask(req.user.id, req.params.projectId, req.body || {})
    res.status(201).json({ success: true, task })
  } catch (error) {
    next(error)
  }
}

export async function updateHandler(req, res, next) {
  try {
    const task = await taskService.updateTask(req.user.id, req.params.taskId, req.body || {})
    res.json({ success: true, task })
  } catch (error) {
    next(error)
  }
}

export async function moveHandler(req, res, next) {
  try {
    const { status, beforeId, afterId } = req.body || {}
    const task = await taskService.moveTask(req.user.id, req.params.taskId, {
      status,
      beforeId,
      afterId,
    })
    res.json({ success: true, task })
  } catch (error) {
    next(error)
  }
}

export async function deleteHandler(req, res, next) {
  try {
    const result = await taskService.deleteTask(req.user.id, req.params.taskId)
    res.json({ success: true, ...result })
  } catch (error) {
    next(error)
  }
}

export async function assigneesHandler(req, res, next) {
  try {
    const assignees = await taskService.listAssignees()
    res.json({ success: true, assignees })
  } catch (error) {
    next(error)
  }
}

export async function mineHandler(req, res, next) {
  try {
    const { scope, limit = 500, offset = 0 } = req.query
    const data = await taskService.listMyTasks(req.user.id, {
      scope,
      limit: parseInt(limit),
      offset: parseInt(offset),
    })
    res.json({ success: true, ...data })
  } catch (error) {
    next(error)
  }
}
