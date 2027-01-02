import { describe, expect, it } from 'vitest'
import {
  groupTasksByStatus,
  moveTaskLocally,
  movePayloadForDrop,
  sortBoardTasks,
  sortedSubtasks,
  subtaskProgress,
  taskKey,
} from '../taskBoard.js'

const task = (id, status, position, createdAt = '2026-12-01T00:00:00Z', number = 1) => ({
  id,
  status,
  position,
  createdAt,
  number,
  project: { key: 'APP' },
})

describe('taskKey', () => {
  it('formats the Jira-style key from the project key + number', () => {
    expect(taskKey({ number: 12, project: { key: 'APP' } })).toBe('APP-12')
    expect(taskKey({ number: 12 })).toBeNull()
    expect(taskKey(null)).toBeNull()
  })

  it('prefers the per-project number over the global fallback', () => {
    expect(taskKey({ number: 99, projectNumber: 3, project: { key: 'APP' } })).toBe('APP-3')
  })
})

describe('sortBoardTasks / groupTasksByStatus', () => {
  it('orders by position, then newest first on ties', () => {
    const sorted = sortBoardTasks([
      task('b', 'TODO', 1, '2026-12-02T00:00:00Z'),
      task('a', 'TODO', 1, '2026-12-03T00:00:00Z'),
      task('c', 'TODO', -1),
    ])
    expect(sorted.map((t) => t.id)).toEqual(['c', 'a', 'b'])
  })

  it('groups a flat list into the five board columns', () => {
    const columns = groupTasksByStatus([
      task('b1', 'BACKLOG', 0),
      task('t1', 'TODO', 0),
      task('t2', 'TODO', -1),
      task('p1', 'IN_PROGRESS', 0),
      task('r1', 'IN_REVIEW', 0),
      task('d1', 'DONE', 0),
    ])
    expect(Object.keys(columns)).toEqual(['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'])
    expect(columns.TODO.map((t) => t.id)).toEqual(['t2', 't1'])
    expect(columns.DONE.map((t) => t.id)).toEqual(['d1'])
  })
})

describe('movePayloadForDrop', () => {
  const columns = {
    TODO: [task('t1', 'TODO', 0), task('t2', 'TODO', 1), task('t3', 'TODO', 2)],
    IN_PROGRESS: [task('p1', 'IN_PROGRESS', 0), task('p2', 'IN_PROGRESS', 1)],
    DONE: [],
  }

  it('returns null when the drop is cancelled', () => {
    expect(
      movePayloadForDrop(columns, {
        draggableId: 't1',
        source: { droppableId: 'TODO', index: 0 },
        destination: null,
      })
    ).toBeNull()
  })

  it('anchors between neighbours when dropping mid-column in another status', () => {
    const payload = movePayloadForDrop(columns, {
      draggableId: 't1',
      source: { droppableId: 'TODO', index: 0 },
      destination: { droppableId: 'IN_PROGRESS', index: 1 },
    })
    expect(payload).toEqual({
      taskId: 't1',
      status: 'IN_PROGRESS',
      beforeId: 'p1',
      afterId: 'p2',
    })
  })

  it('uses only afterId when dropping on top, only beforeId at the bottom', () => {
    const top = movePayloadForDrop(columns, {
      draggableId: 't1',
      source: { droppableId: 'TODO', index: 0 },
      destination: { droppableId: 'IN_PROGRESS', index: 0 },
    })
    expect(top).toEqual({ taskId: 't1', status: 'IN_PROGRESS', beforeId: null, afterId: 'p1' })

    const bottom = movePayloadForDrop(columns, {
      draggableId: 't1',
      source: { droppableId: 'TODO', index: 0 },
      destination: { droppableId: 'IN_PROGRESS', index: 2 },
    })
    expect(bottom).toEqual({ taskId: 't1', status: 'IN_PROGRESS', beforeId: 'p2', afterId: null })
  })
})

describe('subtaskProgress / sortedSubtasks', () => {
  const subtasks = [
    { id: 's1', status: 'DONE', position: 1, createdAt: '2026-12-01T00:00:00Z' },
    { id: 's2', status: 'TODO', position: 0, createdAt: '2026-12-02T00:00:00Z' },
    { id: 's3', status: 'DONE', position: 2, createdAt: '2026-12-03T00:00:00Z' },
  ]

  it('counts done children for the progress chip', () => {
    expect(subtaskProgress({ subtasks })).toEqual({ total: 3, done: 2 })
  })

  it('treats a card without sub-tasks as an empty list', () => {
    expect(subtaskProgress({})).toEqual({ total: 0, done: 0 })
    expect(subtaskProgress(null)).toEqual({ total: 0, done: 0 })
    expect(sortedSubtasks(null)).toEqual([])
  })

  it('returns the children in board order', () => {
    expect(sortedSubtasks({ subtasks }).map((sub) => sub.id)).toEqual(['s2', 's1', 's3'])
  })
})

describe('moveTaskLocally', () => {
  const tasks = [
    task('t1', 'TODO', 0),
    task('t2', 'TODO', 2),
    task('p1', 'IN_PROGRESS', 0),
  ]

  it('moves between columns using the midpoint of the anchors', () => {
    const next = moveTaskLocally(tasks, {
      taskId: 'p1',
      status: 'TODO',
      beforeId: 't1',
      afterId: 't2',
    })
    const moved = next.find((t) => t.id === 'p1')
    expect(moved.status).toBe('TODO')
    expect(moved.position).toBe(1)
  })

  it('leaves every other task untouched', () => {
    const next = moveTaskLocally(tasks, { taskId: 'p1', status: 'DONE' })
    expect(next.find((t) => t.id === 't1')).toBe(tasks[0])
    expect(next.find((t) => t.id === 't2')).toBe(tasks[1])
  })
})
