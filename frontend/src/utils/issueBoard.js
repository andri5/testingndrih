import { ISSUE_STATUS_VALUES, issueStatusMeta } from '../constants/issueStatus'

/** Jira-style key shown on cards, e.g. `BUG-12`. */
export function issueKey(issue) {
  return issue?.number != null ? `BUG-${issue.number}` : null
}

function positionOf(issue) {
  return typeof issue?.position === 'number' ? issue.position : 0
}

function createdTime(issue) {
  const time = new Date(issue?.createdAt || 0).getTime()
  return Number.isNaN(time) ? 0 : time
}

/** Column order: board rank first (lower = higher), newest first on ties. */
export function sortBoardIssues(list = []) {
  return [...list].sort((a, b) => {
    const diff = positionOf(a) - positionOf(b)
    if (diff !== 0) return diff
    return createdTime(b) - createdTime(a)
  })
}

/** `{ OPEN: [...], IN_PROGRESS: [...], RESOLVED: [...], CLOSED: [...] }` from a flat issue list. */
export function groupIssuesByStatus(issues = []) {
  const columns = Object.fromEntries(ISSUE_STATUS_VALUES.map((s) => [s, []]))
  for (const issue of issues) {
    columns[issueStatusMeta(issue?.status).value].push(issue)
  }
  for (const key of Object.keys(columns)) columns[key] = sortBoardIssues(columns[key])
  return columns
}

/**
 * Translate an rbd drop result into the PATCH /issues/:id/move payload.
 * `beforeId` = card right above the drop slot, `afterId` = card right below it.
 * Returns null when the drop is a no-op (same column + index) or was cancelled.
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
  const issueId = dropResult.draggableId
  const targetStatus = issueStatusMeta(destination.droppableId).value
  const rest = (columns?.[targetStatus] || []).filter((issue) => issue.id !== issueId)
  const index = Math.max(0, Math.min(destination.index, rest.length))
  return {
    issueId,
    status: targetStatus,
    beforeId: rest[index - 1]?.id || null,
    afterId: rest[index]?.id || null,
  }
}

/**
 * Optimistic local move: mirrors the server midpoint math so the card lands in the
 * same spot right after the drop, before the API responds.
 */
export function moveIssueLocally(issues = [], payload) {
  const targetStatus = issueStatusMeta(payload?.status).value
  const columns = groupIssuesByStatus(issues)
  const targetColumn = columns[targetStatus] || []
  const before = targetColumn.find((issue) => issue.id === payload?.beforeId)
  const after = targetColumn.find((issue) => issue.id === payload?.afterId)

  let position = 0
  if (before && after) position = (positionOf(before) + positionOf(after)) / 2
  else if (before) position = positionOf(before) + 1
  else if (after) position = positionOf(after) - 1

  return issues.map((issue) =>
    issue.id === payload?.issueId ? { ...issue, status: targetStatus, position } : issue
  )
}
