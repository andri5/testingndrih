import { describe, expect, it } from 'vitest'
import {
  applyScenarioMove,
  boardColumnsFor,
  columnKeyForScenario,
  folderLabelFor,
  groupScenarios,
  movePayloadForDrop,
  normalizeCasePriority,
  normalizeCaseType,
} from '../caseBoard.js'
import { CASE_UNFILED_KEY } from '../../constants/caseBoard.js'

const folderOptions = [
  { id: 'f-login', label: 'Login' },
  { id: 'f-checkout', label: 'Login / Checkout' },
]

const scenario = (id, patch = {}) => ({
  id,
  name: `Case ${id}`,
  priority: 'MEDIUM',
  caseType: 'Functional',
  folderId: null,
  ...patch,
})

describe('normalize helpers', () => {
  it('normalizes priority values and falls back to MEDIUM', () => {
    expect(normalizeCasePriority('high')).toBe('HIGH')
    expect(normalizeCasePriority('CRITICAL')).toBe('CRITICAL')
    expect(normalizeCasePriority('urgent')).toBe('MEDIUM')
    expect(normalizeCasePriority(null)).toBe('MEDIUM')
  })

  it('normalizes case types and falls back to Other', () => {
    expect(normalizeCaseType('regression')).toBe('Regression')
    expect(normalizeCaseType(' Smoke ')).toBe('Smoke')
    expect(normalizeCaseType(null)).toBe('Other')
    expect(normalizeCaseType('weird-type')).toBe('Other')
  })
})

describe('boardColumnsFor', () => {
  it('returns the four priority columns by default', () => {
    expect(boardColumnsFor('priority').map((c) => c.key)).toEqual([
      'CRITICAL',
      'HIGH',
      'MEDIUM',
      'LOW',
    ])
  })

  it('returns the four case-type columns', () => {
    expect(boardColumnsFor('caseType').map((c) => c.key)).toEqual([
      'Functional',
      'Regression',
      'Smoke',
      'Other',
    ])
  })

  it('builds folder columns from the folder scope plus Tanpa folder', () => {
    const columns = boardColumnsFor('folder', folderOptions)
    expect(columns.map((c) => c.key)).toEqual(['f-login', 'f-checkout', CASE_UNFILED_KEY])
    expect(columns[columns.length - 1].label).toBe('Tanpa folder')
  })
})

describe('columnKeyForScenario', () => {
  it('maps a case to its column for every group-by', () => {
    const item = scenario('1', { priority: 'HIGH', caseType: 'Smoke', folderId: 'f-login' })
    expect(columnKeyForScenario(item, 'priority')).toBe('HIGH')
    expect(columnKeyForScenario(item, 'caseType')).toBe('Smoke')
    expect(columnKeyForScenario(item, 'folder')).toBe('f-login')
    expect(columnKeyForScenario(scenario('2'), 'folder')).toBe(CASE_UNFILED_KEY)
  })
})

describe('groupScenarios', () => {
  it('groups by priority and puts unknown priorities into MEDIUM', () => {
    const columns = groupScenarios(
      [
        scenario('a', { priority: 'CRITICAL' }),
        scenario('b', { priority: 'nope' }),
        scenario('c', { priority: 'LOW' }),
      ],
      'priority'
    )
    const byKey = Object.fromEntries(columns.map((c) => [c.key, c.items.map((i) => i.id)]))
    expect(byKey.CRITICAL).toEqual(['a'])
    expect(byKey.MEDIUM).toEqual(['b'])
    expect(byKey.LOW).toEqual(['c'])
    expect(byKey.HIGH).toEqual([])
  })

  it('groups by type and puts null caseType into Other', () => {
    const columns = groupScenarios(
      [scenario('a', { caseType: 'Regression' }), scenario('b', { caseType: null })],
      'caseType'
    )
    const byKey = Object.fromEntries(columns.map((c) => [c.key, c.items.map((i) => i.id)]))
    expect(byKey.Regression).toEqual(['a'])
    expect(byKey.Other).toEqual(['b'])
  })

  it('groups by folder, falling back to Tanpa folder for folders outside the scope', () => {
    const columns = groupScenarios(
      [
        scenario('a', { folderId: 'f-login' }),
        scenario('b', { folderId: null }),
        scenario('c', { folderId: 'f-outside-scope' }),
      ],
      'folder',
      folderOptions
    )
    const byKey = Object.fromEntries(columns.map((c) => [c.key, c.items.map((i) => i.id)]))
    expect(byKey['f-login']).toEqual(['a'])
    expect(byKey[CASE_UNFILED_KEY]).toEqual(['b', 'c'])
  })
})

describe('movePayloadForDrop', () => {
  it('returns null when the drop is cancelled or stays in the same column', () => {
    expect(
      movePayloadForDrop(
        { draggableId: 'a', source: { droppableId: 'LOW', index: 0 }, destination: null },
        'priority'
      )
    ).toBeNull()
    expect(
      movePayloadForDrop(
        {
          draggableId: 'a',
          source: { droppableId: 'LOW', index: 0 },
          destination: { droppableId: 'LOW', index: 1 },
        },
        'priority'
      )
    ).toBeNull()
  })

  it('translates a priority drop', () => {
    const payload = movePayloadForDrop(
      {
        draggableId: 'case-1',
        source: { droppableId: 'LOW', index: 0 },
        destination: { droppableId: 'HIGH', index: 0 },
      },
      'priority'
    )
    expect(payload).toEqual({
      scenarioId: 'case-1',
      groupBy: 'priority',
      field: 'priority',
      value: 'HIGH',
    })
  })

  it('translates a case-type drop with normalization', () => {
    const payload = movePayloadForDrop(
      {
        draggableId: 'case-1',
        source: { droppableId: 'Other', index: 0 },
        destination: { droppableId: 'Smoke', index: 0 },
      },
      'caseType'
    )
    expect(payload).toEqual({
      scenarioId: 'case-1',
      groupBy: 'caseType',
      field: 'caseType',
      value: 'Smoke',
    })
  })

  it('translates a folder drop, including Tanpa folder to null', () => {
    const toFolder = movePayloadForDrop(
      {
        draggableId: 'case-1',
        source: { droppableId: CASE_UNFILED_KEY, index: 0 },
        destination: { droppableId: 'f-login', index: 0 },
      },
      'folder'
    )
    expect(toFolder).toEqual({ scenarioId: 'case-1', groupBy: 'folder', folderId: 'f-login' })

    const toUnfiled = movePayloadForDrop(
      {
        draggableId: 'case-1',
        source: { droppableId: 'f-login', index: 0 },
        destination: { droppableId: CASE_UNFILED_KEY, index: 0 },
      },
      'folder'
    )
    expect(toUnfiled).toEqual({ scenarioId: 'case-1', groupBy: 'folder', folderId: null })
  })
})

describe('applyScenarioMove', () => {
  const list = [
    scenario('a', { priority: 'LOW' }),
    scenario('b', { priority: 'LOW', folderId: 'f-login' }),
  ]

  it('updates the moved case priority and leaves the rest untouched', () => {
    const next = applyScenarioMove(list, {
      scenarioId: 'a',
      groupBy: 'priority',
      field: 'priority',
      value: 'CRITICAL',
    })
    expect(next[0].priority).toBe('CRITICAL')
    expect(next[1]).toBe(list[1])
  })

  it('updates caseType and folderId', () => {
    expect(
      applyScenarioMove(list, {
        scenarioId: 'a',
        groupBy: 'caseType',
        field: 'caseType',
        value: 'Smoke',
      })[0].caseType
    ).toBe('Smoke')
    expect(
      applyScenarioMove(list, { scenarioId: 'b', groupBy: 'folder', folderId: null })[1].folderId
    ).toBeNull()
  })

  it('returns the same list for an empty payload', () => {
    expect(applyScenarioMove(list, null)).toBe(list)
  })
})

describe('folderLabelFor', () => {
  it('prefers the scenario folder, then the folder-tree label, then null', () => {
    expect(
      folderLabelFor({ folderId: 'f-login', folder: { id: 'f-login', name: 'Login' } }, folderOptions)
    ).toBe('Login')
    expect(folderLabelFor({ folderId: 'f-login', folder: null }, folderOptions)).toBe('Login')
    expect(folderLabelFor({ folderId: null }, folderOptions)).toBeNull()
  })
})

