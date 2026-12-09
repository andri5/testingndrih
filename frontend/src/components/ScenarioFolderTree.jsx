import { useEffect, useMemo, useState } from 'react'
import {
  Briefcase,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Inbox,
  Layers,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Trash2,
} from 'lucide-react'
import { useFolderStore } from '../store/folderStore'
import toast from 'react-hot-toast'
import { findSqlInjectionInForm, SQLI_REJECT_MESSAGE } from '../utils/sqlInjectionGuard'
import { FIELD_RULES, validateField } from '../utils/validation'

/** SQLi + title validation for project / modul / folder names. Returns true when OK (toasts on failure). */
function isValidFolderName(name) {
  if (findSqlInjectionInForm({ name })) {
    toast.error(SQLI_REJECT_MESSAGE)
    return false
  }
  const message = validateField('title', name, { required: true, label: 'Nama' })
  if (message) {
    toast.error(message)
    return false
  }
  return true
}

function readScenarioDragId(dt) {
  const custom = (dt.getData('application/x-scenario-id') || '').trim()
  if (custom) return custom
  const plain = (dt.getData('text/plain') || '').trim()
  if (plain.startsWith('folder:')) return ''
  return plain
}

function readFolderDragId(dt) {
  const custom = (dt.getData('application/x-folder-id') || '').trim()
  if (custom) return custom
  const plain = (dt.getData('text/plain') || '').trim()
  return plain.startsWith('folder:') ? plain.slice('folder:'.length) : ''
}

function FolderNode({
  node,
  depth,
  selectedKey,
  expandedIds,
  onSelect,
  onToggle,
  onDropScenario,
  onRename,
  onDelete,
  onCreateChild,
  isProjectRoot = false,
  readOnly = false,
}) {
  const isExpanded = expandedIds.has(node.id)
  const isActive = selectedKey === node.id
  const [menuOpen, setMenuOpen] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const Icon = isProjectRoot ? Briefcase : isExpanded ? FolderOpen : Folder

  return (
    <div>
      <div
        className={`group flex items-center gap-1 px-2 py-1.5 rounded-md text-sm cursor-pointer transition-colors ${
          isActive ? 'bg-brand-soft text-brand-ink' : 'text-ink-muted hover:bg-white hover:text-ink'
        } ${dragOver ? 'ring-2 ring-brand bg-brand-soft/50' : ''}`}
        style={{ paddingLeft: 8 + depth * 12 }}
        onClick={() => onSelect(node.id)}
        onDragOver={(e) => {
          e.preventDefault()
          e.stopPropagation()
          e.dataTransfer.dropEffect = 'move'
          setDragOver(true)
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false)
        }}
        onDrop={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setDragOver(false)
          const scenarioId = readScenarioDragId(e.dataTransfer)
          const folderId = readFolderDragId(e.dataTransfer)
          // Prefer scenario move when both present (shouldn't happen)
          onDropScenario?.({
            scenarioId: scenarioId || undefined,
            folderId: scenarioId ? undefined : folderId || undefined,
            targetFolderId: node.id,
          })
        }}
        draggable
        onDragStart={(e) => {
          e.dataTransfer.setData('application/x-folder-id', node.id)
          e.dataTransfer.setData('text/plain', `folder:${node.id}`)
          e.dataTransfer.effectAllowed = 'move'
        }}
      >
        <button
          type="button"
          className="w-4 h-4 flex items-center justify-center text-ink-subtle shrink-0"
          onClick={(e) => {
            e.stopPropagation()
            onToggle(node.id)
          }}
        >
          {node.children?.length ? (
            isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
          ) : (
            <span className="w-3" />
          )}
        </button>
        <Icon size={15} className="shrink-0 text-brand" />
        <span className="flex-1 truncate font-medium min-w-0">{node.name}</span>
        {isProjectRoot ? (
          <span className="text-[9px] font-bold uppercase tracking-wide text-brand bg-brand-soft border border-brand/20 rounded px-1 py-0.5 shrink-0">
            Project
          </span>
        ) : null}
        <span className="text-[10px] text-ink-subtle tabular-nums shrink-0">
          {node.countRecursive ?? node.count ?? 0}
        </span>
        {!readOnly ? (
          <div className="relative">
            <button
              type="button"
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-surface-muted"
              onClick={(e) => {
                e.stopPropagation()
                setMenuOpen((v) => !v)
              }}
            >
              <MoreHorizontal size={14} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-6 z-20 w-40 rounded-md border border-surface-border bg-white shadow-lg py-1 text-xs">
                <button
                  type="button"
                  className="w-full px-3 py-1.5 text-left hover:bg-surface-muted flex items-center gap-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuOpen(false)
                    onCreateChild(node.id)
                  }}
                >
                  <FolderPlus size={12} /> {isProjectRoot ? 'New modul' : 'New fitur'}
                </button>
                <button
                  type="button"
                  className="w-full px-3 py-1.5 text-left hover:bg-surface-muted flex items-center gap-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuOpen(false)
                    onRename(node)
                  }}
                >
                  <Pencil size={12} /> Rename
                </button>
                <button
                  type="button"
                  className="w-full px-3 py-1.5 text-left hover:bg-red-50 text-red-600 flex items-center gap-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    setMenuOpen(false)
                    onDelete(node)
                  }}
                >
                  <Trash2 size={12} /> Delete
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
      {isExpanded &&
        (node.children || []).map((child) => (
          <FolderNode
            key={child.id}
            node={child}
            depth={depth + 1}
            selectedKey={selectedKey}
            expandedIds={expandedIds}
            onSelect={onSelect}
            onToggle={onToggle}
            onDropScenario={readOnly ? undefined : onDropScenario}
            onRename={onRename}
            onDelete={onDelete}
            onCreateChild={onCreateChild}
            readOnly={readOnly}
          />
        ))}
    </div>
  )
}

export default function ScenarioFolderTree({
  onSelectionChange,
  onDropScenario,
  onCollapse,
  readOnly = false,
}) {
  const {
    tree,
    counts,
    selectedKey,
    selectedProjectId,
    expandedIds,
    filterQuery,
    isLoading,
    fetchFolders,
    setSelectedKey,
    setSelectedProjectId,
    setFilterQuery,
    toggleExpanded,
    createFolder,
    createProject,
    renameFolder,
    deleteFolder,
    moveFolder,
  } = useFolderStore()

  useEffect(() => {
    fetchFolders()
  }, [fetchFolders])

  const projects = useMemo(
    () => tree.map((n) => ({ id: n.id, name: n.name, count: n.countRecursive ?? n.count ?? 0 })),
    [tree]
  )

  const activeProject = useMemo(
    () => (selectedProjectId === 'all' ? null : tree.find((r) => r.id === selectedProjectId) || null),
    [tree, selectedProjectId]
  )

  /** Tree shown in sidebar: all roots (projects) OR children of selected project */
  const scopedTree = useMemo(() => {
    if (selectedProjectId === 'all') return tree
    const project = tree.find((r) => r.id === selectedProjectId)
    return project?.children || []
  }, [tree, selectedProjectId])

  const filteredTree = useMemo(() => {
    const q = filterQuery.trim().toLowerCase()
    if (!q) return scopedTree
    const filterNodes = (nodes) =>
      nodes
        .map((n) => {
          const children = filterNodes(n.children || [])
          if (n.name.toLowerCase().includes(q) || children.length) {
            return { ...n, children }
          }
          return null
        })
        .filter(Boolean)
    return filterNodes(scopedTree)
  }, [scopedTree, filterQuery])

  const showingAllProjects = selectedProjectId === 'all'

  const select = (key) => {
    setSelectedKey(key)
    onSelectionChange?.(key)
  }

  const handleDrop = async (payload) => {
    const { scenarioId, folderId, targetFolderId } = payload || {}
    if (scenarioId) {
      onDropScenario?.({ scenarioId, targetFolderId: targetFolderId ?? null })
      return
    }
    if (folderId) {
      if (folderId === targetFolderId) return
      try {
        await moveFolder(folderId, targetFolderId ?? null)
        toast.success('Folder dipindahkan')
      } catch (e) {
        toast.error(e.response?.data?.message || e.message || 'Gagal memindahkan folder')
      }
    }
  }

  const handleCreateProject = async () => {
    const name = window.prompt('Nama project (contoh: eRispro, Aksaya, Portal Vendor)')
    if (!name?.trim()) return
    if (!isValidFolderName(name.trim())) return
    try {
      await createProject(name.trim())
      toast.success('Project dibuat')
      onSelectionChange?.(useFolderStore.getState().selectedKey)
    } catch (e) {
      toast.error(e.response?.data?.message || e.message || 'Gagal membuat project')
    }
  }

  const handleCreate = async (parentId = null) => {
    // No parent: under filtered project → new modul; else new project
    if (!parentId) {
      if (selectedProjectId !== 'all') {
        const name = window.prompt('Nama modul (contoh: Auth and Access, Penerima Manfaat)')
        if (!name?.trim()) return
        if (!isValidFolderName(name.trim())) return
        try {
          await createFolder(name.trim(), selectedProjectId)
          toast.success('Modul dibuat')
        } catch (e) {
          toast.error(e.response?.data?.message || e.message || 'Gagal membuat modul')
        }
        return
      }
      await handleCreateProject()
      return
    }
    const name = window.prompt(
      showingAllProjects && tree.some((r) => r.id === parentId)
        ? 'Nama modul (contoh: Auth and Access)'
        : 'Nama fitur / sub-alur (contoh: Login, Buat Proposal)'
    )
    if (!name?.trim()) return
    if (!isValidFolderName(name.trim())) return
    try {
      await createFolder(name.trim(), parentId)
      toast.success('Folder berhasil dibuat')
    } catch (e) {
      toast.error(e.response?.data?.message || e.message || 'Gagal membuat folder')
    }
  }

  const handleRename = async (node) => {
    const isRoot = tree.some((r) => r.id === node.id)
    const name = window.prompt(isRoot ? 'Rename project' : 'Rename folder', node.name)
    if (!name?.trim() || name.trim() === node.name) return
    if (!isValidFolderName(name.trim())) return
    try {
      await renameFolder(node.id, name.trim())
      toast.success(isRoot ? 'Project diubah' : 'Folder berhasil diubah')
    } catch (e) {
      toast.error(e.response?.data?.message || e.message || 'Gagal rename')
    }
  }

  const handleDelete = async (node) => {
    const isRoot = tree.some((r) => r.id === node.id)
    const msg = isRoot
      ? `Hapus project "${node.name}"? Semua modul/fitur di dalamnya ikut terhapus; case pindah ke No folder.`
      : `Delete folder "${node.name}"? Cases will move to No folder.`
    if (!window.confirm(msg)) return
    try {
      await deleteFolder(node.id)
      onSelectionChange?.(useFolderStore.getState().selectedKey)
      toast.success(isRoot ? 'Project dihapus' : 'Folder berhasil dihapus')
    } catch (e) {
      toast.error(e.response?.data?.message || e.message || 'Gagal menghapus')
    }
  }

  const virtualItem = (key, label, icon, count, { droppable = false } = {}) => (
    <div
      role="button"
      tabIndex={0}
      onClick={() => select(key)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          select(key)
        }
      }}
      onDragOver={(e) => {
        if (!droppable) return
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        e.currentTarget.classList.add('ring-2', 'ring-brand', 'bg-brand-soft/40')
      }}
      onDragLeave={(e) => {
        e.currentTarget.classList.remove('ring-2', 'ring-brand', 'bg-brand-soft/40')
      }}
      onDrop={(e) => {
        if (!droppable) return
        e.preventDefault()
        e.currentTarget.classList.remove('ring-2', 'ring-brand', 'bg-brand-soft/40')
        const scenarioId = readScenarioDragId(e.dataTransfer)
        const draggedFolderId = readFolderDragId(e.dataTransfer)
        handleDrop({
          scenarioId: scenarioId || undefined,
          folderId: scenarioId ? undefined : draggedFolderId || undefined,
          targetFolderId: null,
        })
      }}
      className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-sm transition-colors cursor-pointer ${
        selectedKey === key ? 'bg-brand-soft text-brand-ink' : 'text-ink-muted hover:bg-white hover:text-ink'
      }`}
    >
      {icon}
      <span className="flex-1 text-left font-medium truncate">{label}</span>
      <span className="text-[10px] text-ink-subtle tabular-nums">{count}</span>
    </div>
  )

  const projectCaseCount =
    activeProject != null
      ? counts.byFolderRecursive?.[activeProject.id] ??
        activeProject.countRecursive ??
        activeProject.count ??
        0
      : counts.all || 0

  return (
    <div className="h-full flex flex-col bg-surface-sidebar border-r border-surface-border">
      <div className="px-3 py-3 border-b border-surface-border flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-ink uppercase tracking-wide">Projects</p>
          <p className="text-[10px] text-ink-subtle truncate">
            Project → modul → fitur
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!readOnly ? (
            <button
              type="button"
              onClick={handleCreateProject}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold bg-brand text-white hover:bg-brand-hover"
              title="New project (root folder)"
            >
              <Briefcase size={13} /> New
            </button>
          ) : null}
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              className="w-7 h-7 rounded-md flex items-center justify-center text-ink-muted hover:bg-white hover:text-ink"
              title="Sembunyikan folders"
            >
              <PanelLeftClose size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="px-3 pt-2 space-y-2">
        <label className="block">
          <span className="sr-only">Filter project</span>
          <div className="relative">
            <Briefcase
              size={13}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-brand pointer-events-none"
            />
            <select
              value={selectedProjectId}
              onChange={(e) => {
                const id = e.target.value
                setSelectedProjectId(id)
                onSelectionChange?.(id === 'all' ? 'all' : id)
              }}
              className="w-full appearance-none pl-8 pr-7 py-2 text-xs font-semibold rounded-lg border border-brand/30 bg-brand-soft text-brand-ink focus:outline-none focus:ring-1 focus:ring-brand"
            >
              <option value="all">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-brand pointer-events-none"
            />
          </div>
        </label>
        <input
          value={filterQuery}
          maxLength={FIELD_RULES.search.max}
          onChange={(e) => setFilterQuery(e.target.value)}
          placeholder={
            showingAllProjects ? 'Filter project / modul…' : 'Filter modul / fitur…'
          }
          className="w-full px-2.5 py-1.5 text-xs rounded-md border border-surface-border bg-white text-ink placeholder-ink-subtle focus:outline-none focus:ring-1 focus:ring-brand"
        />
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3 pt-2 space-y-0.5">
        {showingAllProjects
          ? virtualItem('all', 'All cases', <Layers size={15} className="text-brand" />, counts.all || 0)
          : virtualItem(
              activeProject.id,
              `All in ${activeProject.name}`,
              <Briefcase size={15} className="text-brand" />,
              projectCaseCount
            )}
        {virtualItem(
          'unfiled',
          'No folder',
          <Inbox size={15} className="text-ink-subtle" />,
          counts.unfiled || 0,
          { droppable: true }
        )}

        <div className="pt-2 pb-1 px-2.5 flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-subtle">
            {showingAllProjects ? 'Projects' : 'Modules'}
          </span>
          {!showingAllProjects && !readOnly && (
            <button
              type="button"
              onClick={() => handleCreate(null)}
              className="text-[10px] font-semibold text-brand hover:text-brand-hover inline-flex items-center gap-0.5"
            >
              <FolderPlus size={11} /> Modul
            </button>
          )}
        </div>
        <p className="px-2.5 pb-1.5 text-[10px] text-ink-subtle leading-snug">
          {showingAllProjects
            ? 'Root = Project. Di dalam project: modul → fitur. Taruh case di folder fitur.'
            : `Scope: ${activeProject?.name}. Modul → fitur. Drag ⋮⋮ case ke fitur.`}
        </p>

        {isLoading && <p className="px-2.5 text-xs text-ink-subtle">Loading...</p>}
        {!isLoading && filteredTree.length === 0 && (
          <div className="mx-1 mt-1 rounded-lg border border-dashed border-surface-border bg-white/60 px-2.5 py-3">
            <p className="text-xs font-medium text-ink">
              {showingAllProjects ? 'Belum ada project' : 'Belum ada modul di project ini'}
            </p>
            <p className="text-[11px] text-ink-subtle mt-1 leading-snug">
              {showingAllProjects
                ? 'Buat project dulu (mis. eRispro), lalu modul & fitur di dalamnya.'
                : 'Tambah modul (Auth), lalu fitur (Login). Case di folder fitur.'}
            </p>
            {!readOnly ? (
              <button
                type="button"
                onClick={() => handleCreate(null)}
                className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand hover:text-brand-hover"
              >
                <FolderPlus size={12} /> {showingAllProjects ? 'New project' : 'New modul'}
              </button>
            ) : null}
          </div>
        )}
        {filteredTree.map((node) => (
          <FolderNode
            key={node.id}
            node={node}
            depth={0}
            selectedKey={selectedKey}
            expandedIds={expandedIds}
            onSelect={select}
            onToggle={toggleExpanded}
            onDropScenario={readOnly ? undefined : handleDrop}
            onRename={handleRename}
            onDelete={handleDelete}
            onCreateChild={handleCreate}
            isProjectRoot={showingAllProjects}
            readOnly={readOnly}
          />
        ))}
      </div>
    </div>
  )
}
