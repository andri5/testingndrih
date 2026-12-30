import {
  CASE_FOLDER_COLUMN_CLASS,
  CASE_FOLDER_DOT_CLASS,
  CASE_PRIORITY_COLUMNS,
  CASE_TYPE_COLUMNS,
  CASE_UNFILED_COLUMN,
  CASE_UNFILED_KEY,
} from '../constants/caseBoard'

const PRIORITY_KEYS = CASE_PRIORITY_COLUMNS.map((col) => col.key)
const TYPE_KEYS = CASE_TYPE_COLUMNS.map((col) => col.key)
const DEFAULT_PRIORITY = 'MEDIUM'
const DEFAULT_TYPE = 'Other'

export function normalizeCasePriority(value) {
  const raw = String(value || '').trim().toUpperCase()
  return PRIORITY_KEYS.includes(raw) ? raw : DEFAULT_PRIORITY
}

export function normalizeCaseType(value) {
  const raw = String(value || '').trim().toLowerCase()
  return TYPE_KEYS.find((key) => key.toLowerCase() === raw) || DEFAULT_TYPE
}

/** Columns for the selected group-by (folder columns come from the folder-tree scope). */
export function boardColumnsFor(groupBy, folderOptions = []) {
  if (groupBy === 'caseType') return CASE_TYPE_COLUMNS
  if (groupBy === 'folder') {
    return [
      ...folderOptions.map((folder) => ({
        key: folder.id,
        label: folder.label,
        dotClass: CASE_FOLDER_DOT_CLASS,
        columnClass: CASE_FOLDER_COLUMN_CLASS,
        headerClass: 'text-ink',
      })),
      CASE_UNFILED_COLUMN,
    ]
  }
  return CASE_PRIORITY_COLUMNS
}

/** Column key of a case for the active group-by. */
export function columnKeyForScenario(scenario, groupBy) {
  if (groupBy === 'caseType') return normalizeCaseType(scenario?.caseType)
  if (groupBy === 'folder') return scenario?.folderId || CASE_UNFILED_KEY
  return normalizeCasePriority(scenario?.priority)
}

/** Group cases into board columns (each column keeps the incoming list order). */
export function groupScenarios(scenarios = [], groupBy = 'priority', folderOptions = []) {
  const columns = boardColumnsFor(groupBy, folderOptions).map((col) => ({ ...col, items: [] }))
  const byKey = new Map(columns.map((col) => [col.key, col]))
  const fallbackKey =
    groupBy === 'folder' ? CASE_UNFILED_KEY : groupBy === 'caseType' ? DEFAULT_TYPE : DEFAULT_PRIORITY

  for (const scenario of scenarios) {
    const column = byKey.get(columnKeyForScenario(scenario, groupBy)) || byKey.get(fallbackKey)
    if (column) column.items.push(scenario)
  }
  return columns
}

/**
 * Translate an rbd drop result into the mutation that applies it.
 * Same-column drops are ignored for now (cases have no persisted per-column rank).
 */
export function movePayloadForDrop(dropResult, groupBy) {
  const destination = dropResult?.destination
  const source = dropResult?.source
  if (!destination) return null
  if (source && source.droppableId === destination.droppableId) return null

  const scenarioId = dropResult.draggableId
  const columnKey = destination.droppableId

  if (groupBy === 'folder') {
    return {
      scenarioId,
      groupBy: 'folder',
      folderId: columnKey === CASE_UNFILED_KEY ? null : columnKey,
    }
  }
  if (groupBy === 'caseType') {
    return {
      scenarioId,
      groupBy: 'caseType',
      field: 'caseType',
      value: normalizeCaseType(columnKey),
    }
  }
  return {
    scenarioId,
    groupBy: 'priority',
    field: 'priority',
    value: normalizeCasePriority(columnKey),
  }
}

/** Optimistic local update after a board drop. */
export function applyScenarioMove(scenarios = [], payload) {
  if (!payload) return scenarios
  return scenarios.map((scenario) => {
    if (scenario.id !== payload.scenarioId) return scenario
    if (payload.groupBy === 'folder') {
      return { ...scenario, folderId: payload.folderId }
    }
    return { ...scenario, [payload.field]: payload.value }
  })
}

/** Folder label for a card (falls back to the folder-tree scope when `folder` is stale). */
export function folderLabelFor(scenario, folderOptions = []) {
  const id = scenario?.folderId
  if (!id) return null
  if (scenario?.folder?.id === id && scenario?.folder?.name) return scenario.folder.name
  return folderOptions.find((folder) => folder.id === id)?.label || scenario?.folder?.name || null
}
