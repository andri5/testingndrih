import { TASK_STATUS_VALUES, taskStatusMeta } from '../constants/taskStatus'

/** Jira-style key shown on cards, e.g. `APP-12` (per-project number, falls back to global). */
export function taskKey(task) {
  const key = task?.project?.key
  const number = task?.projectNumber ?? task?.number
  return number != null && key ? `${key}-${number}` : null
}

function positionOf(task) {
  return typeof task?.position === 'number' ? task.position : 0
}

function createdTime(task) {
  const time = new Date(task?.createdAt || 0).getTime()
  return Number.isNaN(time) ? 0 : time
}

/** Column order: board rank first (lower = higher), newest first on ties. */
export function sortBoardTasks(list = []) {
  return [...list].sort((a, b) => {
    const diff = positionOf(a) - positionOf(b)
    if (diff !== 0) return diff
    return createdTime(b) - createdTime(a)
  })
}

/** `{ BACKLOG: [...], TODO: [...], ... }` from a flat task list. */
export function groupTasksByStatus(tasks = []) {
  const columns = Object.fromEntries(TASK_STATUS_VALUES.map((s) => [s, []]))
  for (const task of tasks) {
    columns[taskStatusMeta(task?.status).value].push(task)
  }
  for (const key of Object.keys(columns)) columns[key] = sortBoardTasks(columns[key])
  return columns
}

/**
 * Translate a react-beautiful-dnd drop result into the PATCH /tasks/:id/move payload.
 * `beforeId` = card right above the drop slot, `afterId` = card right below it.
 */
export function movePayloadForDrop(columns, dropResult) {
  const source = dropResult?.source
  const destination = dropResult?.destination
  if (!destination) return null
  if (
    source &&
    source.droppableId === destination.droppableId &&
    source.index === destination.index
  ) {
    return null
  }
  const taskId = dropResult.draggableId
  const targetStatus = taskStatusMeta(destination.droppableId).value
  const rest = (columns?.[targetStatus] || []).filter((task) => task.id !== taskId)
  const index = Math.max(0, Math.min(destination.index, rest.length))
  return {
    taskId,
    status: targetStatus,
    beforeId: rest[index - 1]?.id || null,
    afterId: rest[index]?.id || null,
  }
}

/** Sub-tasks of a card in board order (they are not draggable, just summary rows). */
export function sortedSubtasks(task) {
  const list = Array.isArray(task?.subtasks) ? task.subtasks : []
  return sortBoardTasks(list)
}

/** `{ total, done }` for the sub-task progress chip on a board card. */
export function subtaskProgress(task) {
  const list = Array.isArray(task?.subtasks) ? task.subtasks : []
  const done = list.filter((sub) => sub?.status === 'DONE').length
  return { total: list.length, done }
}

/** Optimistic local move mirroring the server midpoint math. */
export function moveTaskLocally(tasks = [], payload) {
  const targetStatus = taskStatusMeta(payload?.status).value
  const columns = groupTasksByStatus(tasks)
  const targetColumn = columns[targetStatus] || []
  const before = targetColumn.find((task) => task.id === payload?.beforeId)
  const after = targetColumn.find((task) => task.id === payload?.afterId)

  let position = 0
  if (before && after) position = (positionOf(before) + positionOf(after)) / 2
  else if (before) position = positionOf(before) + 1
  else if (after) position = positionOf(after) - 1

  return tasks.map((task) =>
    task.id === payload?.taskId ? { ...task, status: targetStatus, position } : task
  )
}
