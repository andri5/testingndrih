import { create } from 'zustand'
import { scenarioFolderAPI } from '../services/api'

/** Root folders are treated as Projects (lightweight — same ScenarioFolder model). */
export function getProjectRoots(tree = []) {
  return (tree || []).map((n) => ({
    id: n.id,
    name: n.name,
    count: n.count || 0,
    children: n.children || [],
  }))
}

export function findFolderInTree(tree, id) {
  if (!id || !tree?.length) return null
  for (const n of tree) {
    if (n.id === id) return n
    const hit = findFolderInTree(n.children || [], id)
    if (hit) return hit
  }
  return null
}

/** Walk up via parent links in a flattened sense — tree only has children, so search. */
export function findProjectIdForFolder(tree, folderId) {
  if (!folderId) return null
  for (const root of tree || []) {
    if (root.id === folderId) return root.id
    if (findFolderInTree(root.children || [], folderId)) return root.id
  }
  return null
}

export const useFolderStore = create((set, get) => ({
  tree: [],
  counts: { all: 0, unfiled: 0, byFolder: {}, byFolderRecursive: {} },
  selectedKey: 'all', // 'all' | 'unfiled' | folderId
  /** 'all' | root folder id — filters sidebar + default scope */
  selectedProjectId: 'all',
  expandedIds: new Set(),
  isLoading: false,
  error: null,
  filterQuery: '',

  setSelectedKey: (selectedKey) => set({ selectedKey }),
  setFilterQuery: (filterQuery) => set({ filterQuery }),

  setSelectedProjectId: (selectedProjectId) => {
    const next = selectedProjectId || 'all'
    set({ selectedProjectId: next })
    // Scope list to that project (include descendants) when picking a project
    if (next !== 'all') {
      set({ selectedKey: next })
    } else {
      set({ selectedKey: 'all' })
    }
  },

  toggleExpanded: (id) => {
    const next = new Set(get().expandedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    set({ expandedIds: next })
  },

  expandMany: (ids) => {
    const next = new Set(get().expandedIds)
    ids.forEach((id) => next.add(id))
    set({ expandedIds: next })
  },

  fetchFolders: async () => {
    set({ isLoading: true, error: null })
    try {
      const res = await scenarioFolderAPI.list()
      const tree = res.data.tree || []
      const selectedProjectId = get().selectedProjectId
      // Drop stale project filter if root was deleted
      const stillExists =
        selectedProjectId === 'all' || tree.some((r) => r.id === selectedProjectId)
      set({
        tree,
        counts: res.data.counts || { all: 0, unfiled: 0, byFolder: {}, byFolderRecursive: {} },
        isLoading: false,
        ...(stillExists ? {} : { selectedProjectId: 'all', selectedKey: 'all' }),
      })
    } catch (error) {
      set({
        error: error.response?.data?.message || 'Failed to load folders',
        isLoading: false,
      })
    }
  },

  createFolder: async (name, parentId = null) => {
    const res = await scenarioFolderAPI.create(name, parentId)
    await get().fetchFolders()
    if (parentId) get().expandMany([parentId])
    return res.data.folder
  },

  /** Create a root folder (= Project). */
  createProject: async (name) => {
    const folder = await get().createFolder(name, null)
    if (folder?.id) {
      set({ selectedProjectId: folder.id, selectedKey: folder.id })
      get().expandMany([folder.id])
    }
    return folder
  },

  renameFolder: async (id, name) => {
    await scenarioFolderAPI.update(id, { name })
    await get().fetchFolders()
  },

  moveFolder: async (id, parentId) => {
    await scenarioFolderAPI.update(id, { parentId })
    await get().fetchFolders()
  },

  deleteFolder: async (id) => {
    await scenarioFolderAPI.delete(id)
    const state = get()
    const patch = {}
    if (state.selectedKey === id) patch.selectedKey = 'all'
    if (state.selectedProjectId === id) {
      patch.selectedProjectId = 'all'
      patch.selectedKey = 'all'
    }
    if (Object.keys(patch).length) set(patch)
    await get().fetchFolders()
  },

  activeFolderIdForCreate: () => {
    const key = get().selectedKey
    if (key === 'all' || key === 'unfiled') {
      const projectId = get().selectedProjectId
      return projectId === 'all' ? null : projectId
    }
    return key
  },

  listParams: () => {
    const key = get().selectedKey
    if (key === 'unfiled') return { unfiled: 'true' }
    if (key === 'all') {
      const projectId = get().selectedProjectId
      if (projectId !== 'all') {
        return { folderId: projectId, includeDescendants: 'true' }
      }
      return {}
    }
    return { folderId: key, includeDescendants: 'true' }
  },

  projects: () => getProjectRoots(get().tree),

  currentProject: () => {
    const id = get().selectedProjectId
    if (id === 'all') return null
    return get().tree.find((r) => r.id === id) || null
  },
}))
