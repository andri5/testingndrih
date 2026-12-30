import { describe, expect, it } from 'vitest'
import {
  groupIssuesByStatus,
  issueKey,
  moveIssueLocally,
  movePayloadForDrop,
  sortBoardIssues,
} from '../issueBoard.js'

const issue = (id, status, position, createdAt = '2026-12-01T00:00:00Z') => ({
  id,
  status,
  position,
  createdAt,
})

describe('issueKey', () => {
  it('formats the Jira-style key from the issue number', () => {
    expect(issueKey({ number: 12 })).toBe('BUG-12')
    expect(issueKey({})).toBeNull()
    expect(issueKey(null)).toBeNull()
  })
})

describe('sortBoardIssues / groupIssuesByStatus', () => {
  it('orders by position, then newest first on ties', () => {
    const sorted = sortBoardIssues([
      issue('b', 'OPEN', 1, '2026-12-02T00:00:00Z'),
      issue('a', 'OPEN', 1, '2026-12-03T00:00:00Z'),
      issue('c', 'OPEN', -1),
    ])
    expect(sorted.map((i) => i.id)).toEqual(['c', 'a', 'b'])
  })

  it('groups a flat list into the four board columns', () => {
    const columns = groupIssuesByStatus([
      issue('o1', 'OPEN', 0),
      issue('p1', 'IN_PROGRESS', 0),
      issue('o2', 'OPEN', -1),
      issue('r1', 'RESOLVED', 0),
      issue('c1', 'CLOSED', 0),
    ])
    expect(Object.keys(columns)).toEqual(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'])
    expect(columns.OPEN.map((i) => i.id)).toEqual(['o2', 'o1'])
    expect(columns.IN_PROGRESS.map((i) => i.id)).toEqual(['p1'])
    expect(columns.RESOLVED.map((i) => i.id)).toEqual(['r1'])
    expect(columns.CLOSED.map((i) => i.id)).toEqual(['c1'])
  })
})

describe('movePayloadForDrop', () => {
  const columns = {
    OPEN: [issue('o1', 'OPEN', 0), issue('o2', 'OPEN', 1), issue('o3', 'OPEN', 2)],
    IN_PROGRESS: [issue('p1', 'IN_PROGRESS', 0), issue('p2', 'IN_PROGRESS', 1)],
    CLOSED: [],
  }

  it('returns null when the drop is cancelled', () => {
    expect(movePayloadForDrop(columns, { draggableId: 'o1', source: { droppableId: 'OPEN', index: 0 }, destination: null })).toBeNull()
  })

  it('returns null when dropped back to the same spot', () => {
    expect(
      movePayloadForDrop(columns, {
        draggableId: 'o2',
        source: { droppableId: 'OPEN', index: 1 },
        destination: { droppableId: 'OPEN', index: 1 },
      })
    ).toBeNull()
  })

  it('anchors between neighbours when dropping mid-column in another status', () => {
    const payload = movePayloadForDrop(columns, {
      draggableId: 'o1',
      source: { droppableId: 'OPEN', index: 0 },
      destination: { droppableId: 'IN_PROGRESS', index: 1 },
    })
    expect(payload).toEqual({ issueId: 'o1', status: 'IN_PROGRESS', beforeId: 'p1', afterId: 'p2' })
  })

  it('uses only afterId when dropping on top of a column', () => {
    const payload = movePayloadForDrop(columns, {
      draggableId: 'o1',
      source: { droppableId: 'OPEN', index: 0 },
      destination: { droppableId: 'IN_PROGRESS', index: 0 },
    })
    expect(payload).toEqual({ issueId: 'o1', status: 'IN_PROGRESS', beforeId: null, afterId: 'p1' })
  })

  it('uses only beforeId when dropping at the bottom or into an empty column', () => {
    const bottom = movePayloadForDrop(columns, {
      draggableId: 'o1',
      source: { droppableId: 'OPEN', index: 0 },
      destination: { droppableId: 'IN_PROGRESS', index: 2 },
    })
    expect(bottom).toEqual({ issueId: 'o1', status: 'IN_PROGRESS', beforeId: 'p2', afterId: null })

    const empty = movePayloadForDrop(columns, {
      draggableId: 'o1',
      source: { droppableId: 'OPEN', index: 0 },
      destination: { droppableId: 'CLOSED', index: 0 },
    })
    expect(empty).toEqual({ issueId: 'o1', status: 'CLOSED', beforeId: null, afterId: null })
  })

  it('ignores the dragged issue itself when computing anchors inside the same column', () => {
    const payload = movePayloadForDrop(columns, {
      draggableId: 'o1',
      source: { droppableId: 'OPEN', index: 0 },
      destination: { droppableId: 'OPEN', index: 2 },
    })
    expect(payload).toEqual({ issueId: 'o1', status: 'OPEN', beforeId: 'o3', afterId: null })
  })
})

describe('moveIssueLocally', () => {
  const issues = [
    issue('o1', 'OPEN', 0),
    issue('o2', 'OPEN', 2),
    issue('p1', 'IN_PROGRESS', 0),
  ]

  it('moves between columns using the midpoint of the anchors', () => {
    const next = moveIssueLocally(issues, {
      issueId: 'p1',
      status: 'OPEN',
      beforeId: 'o1',
      afterId: 'o2',
    })
    const moved = next.find((i) => i.id === 'p1')
    expect(moved.status).toBe('OPEN')
    expect(moved.position).toBe(1)
  })

  it('appends to the bottom and prepends to the top', () => {
    const bottom = moveIssueLocally(issues, { issueId: 'p1', status: 'OPEN', beforeId: 'o2', afterId: null })
    expect(bottom.find((i) => i.id === 'p1').position).toBe(3)

    const top = moveIssueLocally(issues, { issueId: 'p1', status: 'OPEN', beforeId: null, afterId: 'o1' })
    expect(top.find((i) => i.id === 'p1').position).toBe(-1)
  })

  it('leaves every other issue untouched', () => {
    const next = moveIssueLocally(issues, { issueId: 'p1', status: 'CLOSED' })
    expect(next.find((i) => i.id === 'o1')).toBe(issues[0])
    expect(next.find((i) => i.id === 'o2')).toBe(issues[1])
  })
})
