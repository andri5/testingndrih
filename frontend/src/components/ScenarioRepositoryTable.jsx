import { useEffect, useRef, useState } from 'react'
// drag reorder: grip → drop on another row (folder / No folder views)
import {
  Star,
  FileText,
  Pencil,
  Copy,
  Trash2,
  GripVertical,
  CheckCircle2,
  XCircle,
  Circle,
  MoreHorizontal,
} from 'lucide-react'
import SeverityBadge from './SeverityBadge'
import PolarityBadge from './PolarityBadge'
import RichTextView from './RichTextView'
import FolderMovePicker from './FolderMovePicker'

function ActionsMenu({ open, onOpenChange, onOpen, onEdit, onDuplicate, onDelete, s }) {
  const btnRef = useRef(null)
  const menuRef = useRef(null)
  const [pos, setPos] = useState({ right: 8, top: 0, bottom: null, maxHeight: 288 })

  useEffect(() => {
    if (!open) return undefined
    const update = () => {
      const rect = btnRef.current?.getBoundingClientRect()
      if (!rect) return
      const gap = 6
      const menuHeight = menuRef.current?.offsetHeight || 184
      const spaceBelow = window.innerHeight - rect.bottom - gap
      const spaceAbove = rect.top - gap
      const openUp = spaceBelow < Math.min(menuHeight, 288) && spaceAbove > spaceBelow
      const maxHeight = Math.max(160, Math.min(288, openUp ? spaceAbove : spaceBelow))
      setPos({
        right: Math.max(8, window.innerWidth - rect.right),
        top: openUp ? null : rect.bottom + gap,
        bottom: openUp ? window.innerHeight - rect.top + gap : null,
        maxHeight,
      })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open])

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        title="Actions"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="p-1.5 rounded-md hover:bg-surface-muted text-ink-muted border border-transparent hover:border-surface-border"
      >
        <MoreHorizontal size={16} />
      </button>
      {open ? (
        <div
          ref={menuRef}
          style={{
            position: 'fixed',
            right: pos.right,
            ...(pos.top != null ? { top: pos.top } : { bottom: pos.bottom }),
            maxHeight: pos.maxHeight,
          }}
          className="z-[70] w-48 overflow-y-auto overscroll-contain rounded-lg border border-surface-border bg-white shadow-2xl py-1"
        >
          <button
            type="button"
            className="w-full px-3 py-2 text-left text-sm text-ink hover:bg-surface-muted flex items-center gap-2"
            onClick={() => {
              onOpenChange(false)
              onOpen(s)
            }}
          >
            <FileText size={14} /> Open detail
          </button>
          <button
            type="button"
            className="w-full px-3 py-2 text-left text-sm text-ink hover:bg-surface-muted flex items-center gap-2"
            onClick={() => {
              onOpenChange(false)
              onEdit?.(s)
            }}
          >
            <Pencil size={14} /> Edit
          </button>
          <button
            type="button"
            className="w-full px-3 py-2 text-left text-sm text-ink hover:bg-surface-muted flex items-center gap-2"
            onClick={() => {
              onOpenChange(false)
              onDuplicate(s)
            }}
          >
            <Copy size={14} /> Duplicate
          </button>
          <button
            type="button"
            className="w-full px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
            onClick={() => {
              onOpenChange(false)
              onDelete(s)
            }}
          >
            <Trash2 size={14} /> Delete
          </button>
        </div>
      ) : null}
    </>
  )
}

function RowActions({ s, folderOptions, onOpen, onEdit, onDuplicate, onDelete, onMoveRequest }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [open])

  // Always compact: Move + ⋯ (Open / Edit / Duplicate / Delete in menu)
  return (
    <div className="relative flex items-center justify-end gap-1" ref={ref}>
      <FolderMovePicker
        folderOptions={folderOptions}
        currentFolderId={s.folderId || s.folder?.id || null}
        onSelect={(folderId) => onMoveRequest?.(s.id, folderId)}
        variant="icon"
        className="shrink-0"
      />
      <ActionsMenu
        open={open}
        onOpenChange={setOpen}
        onOpen={onOpen}
        onEdit={onEdit}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
        s={s}
      />
    </div>
  )
}


function LastResultBadge({ result, compact = false }) {
  if (!result) {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs text-ink-subtle ${compact ? 'justify-center' : ''}`}
        title="Not Run"
      >
        <Circle size={12} />
        {compact ? null : 'Not Run'}
      </span>
    )
  }
  const total = result.totalSteps || 0
  const done = (result.passedSteps || 0) + (result.failedSteps || 0)
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : null
  const typeHint = result.testType === 'MANUAL' ? 'Manual' : null
  const labelExtra = pct != null ? ` · ${pct}%` : ''

  if (result.status === 'PASSED') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs text-emerald-600 font-medium ${compact ? 'justify-center' : ''}`}
        title={`${typeHint ? `${typeHint} · ` : ''}Passed${labelExtra}`}
      >
        <CheckCircle2 size={13} />
        {compact ? null : `Passed${labelExtra}`}
      </span>
    )
  }
  if (result.status === 'FAILED') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs text-red-600 font-medium ${compact ? 'justify-center' : ''}`}
        title={`${typeHint ? `${typeHint} · ` : ''}Failed${labelExtra}`}
      >
        <XCircle size={13} />
        {compact ? null : `Failed${labelExtra}`}
      </span>
    )
  }
  if (result.status === 'RUNNING') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs text-brand font-medium ${compact ? 'justify-center' : ''}`}
        title={`${typeHint ? `${typeHint} · ` : ''}Running${labelExtra}`}
      >
        <Circle size={12} className="fill-brand text-brand" />
        {compact ? null : `Running${labelExtra}`}
      </span>
    )
  }
  if (result.status === 'BLOCKED') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs text-amber-700 font-medium ${compact ? 'justify-center' : ''}`}
        title="Blocked"
      >
        <Circle size={12} />
        {compact ? null : 'Blocked'}
      </span>
    )
  }
  if (result.status === 'SKIPPED') {
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs text-ink-muted font-medium ${compact ? 'justify-center' : ''}`}
        title="Skipped"
      >
        <Circle size={12} />
        {compact ? null : 'Skipped'}
      </span>
    )
  }
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs text-ink-muted ${compact ? 'justify-center' : ''}`}
      title={result.status}
    >
      <Circle size={12} />
      {compact ? null : result.status}
    </span>
  )
}

export default function ScenarioRepositoryTable({
  scenarios = [],
  selectedIds,
  activeId = null,
  onToggleSelect,
  onToggleSelectAll,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
  onToggleFavorite,
  onMoveRequest,
  onReorder,
  folderOptions = [],
  isLoading,
  emptyTitle = 'Belum ada test case',
  emptyHint = 'Buat case baru untuk fitur ini, lalu isi steps di detail.',
  onCreateEmpty,
  createEmptyLabel = 'New case',
  reorderEnabled = false,
  compact = false,
  readOnly = false,
}) {
  const allSelected = scenarios.length > 0 && scenarios.every((s) => selectedIds.has(s.id))
  const canReorder = Boolean(onReorder) && reorderEnabled && !readOnly
  const [draggingId, setDraggingId] = useState(null)
  const [dropTargetId, setDropTargetId] = useState(null)

  return (
    <div className="linear-card overflow-hidden max-w-full">
      {canReorder && scenarios.length > 1 ? (
        <p className="px-3 py-2 text-[11px] text-ink-muted border-b border-surface-border bg-surface-muted/40">
          Ubah urutan: drag ikon <span className="font-semibold text-ink">⋮⋮</span> ke baris lain (atas/bawah).
          Drag ke sidebar untuk pindah feature folder.
        </p>
      ) : null}
      <p className="px-3 py-1.5 text-[11px] text-ink-muted border-b border-surface-border bg-sky-50/50">
        Klik baris untuk membuka detail. Pakai Move untuk pindah folder, atau ⋯ untuk aksi lainnya.
      </p>
      <div className="table-wrap max-w-full overflow-x-hidden">
        <table className={`w-full text-sm ${compact ? 'table-fixed' : ''}`}>
          <thead className="bg-surface-muted/80 border-b border-surface-border text-left">
            <tr className="text-xs uppercase tracking-wider text-ink-subtle">
              <th className={`${compact ? 'w-9' : 'w-10'} px-2 sm:px-3 py-2.5`}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onToggleSelectAll}
                  className="h-4 w-4 rounded border-surface-border accent-brand"
                />
              </th>
              <th
                className={`${compact ? 'w-7' : 'w-8'} px-1 py-2.5 hidden sm:table-cell`}
                title={canReorder ? 'Drag to reorder' : undefined}
              />
              <th className="px-2 sm:px-3 py-2.5 font-semibold min-w-0">Title</th>
              <th className={`px-3 py-2.5 font-semibold ${compact ? 'hidden' : 'hidden md:table-cell'}`}>
                Folder
              </th>
              <th className={`px-3 py-2.5 font-semibold ${compact ? 'hidden' : 'hidden sm:table-cell'}`}>
                Steps
              </th>
              <th
                className={`px-2 sm:px-3 py-2.5 font-semibold ${
                  compact ? 'hidden' : 'hidden md:table-cell'
                }`}
              >
                Severity
              </th>
              <th
                className={`px-2 sm:px-3 py-2.5 font-semibold ${
                  compact ? 'hidden' : 'hidden md:table-cell'
                }`}
              >
                Jenis
              </th>
              <th
                className={`px-2 py-2.5 font-semibold ${
                  compact ? 'hidden' : 'hidden lg:table-cell'
                }`}
              >
                Last result
              </th>
              <th
                className={`px-1.5 sm:px-2 py-2.5 font-semibold text-right ${
                  compact ? 'w-[4.5rem]' : 'w-[1%] whitespace-nowrap'
                }`}
              >
                {compact ? '' : 'Actions'}
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-ink-subtle">
                  Loading scenarios...
                </td>
              </tr>
            )}
            {!isLoading && scenarios.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center">
                  <p className="text-sm font-medium text-ink">{emptyTitle}</p>
                  <p className="text-xs text-ink-muted mt-1 max-w-md mx-auto">{emptyHint}</p>
                  {onCreateEmpty ? (
                    <button
                      type="button"
                      onClick={onCreateEmpty}
                      className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand text-white hover:bg-brand-hover"
                    >
                      {createEmptyLabel}
                    </button>
                  ) : null}
                </td>
              </tr>
            )}
            {!isLoading &&
              scenarios.map((s) => {
                const selected = selectedIds.has(s.id)
                const isActive = activeId === s.id
                const isDragging = draggingId === s.id
                const isDropTarget = canReorder && dropTargetId === s.id && draggingId && draggingId !== s.id
                return (
                  <tr
                    key={s.id}
                    className={[
                      'border-b border-surface-border/80 hover:bg-brand-soft/30 transition-colors cursor-pointer',
                      isActive
                        ? 'bg-sky-50/90 ring-1 ring-inset ring-sky-200'
                        : selected
                          ? 'bg-brand-soft/40'
                          : 'bg-white',
                      isDragging ? 'opacity-40' : '',
                      isDropTarget ? 'bg-brand-soft/70 shadow-[inset_0_2px_0_0_var(--color-brand,#0d9488)]' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={(e) => {
                      // Ignore interactive controls — Open / checkbox / drag handle handle themselves
                      const tag = e.target?.closest?.(
                        'button, a, input, select, [data-drag-handle], [data-row-action]'
                      )
                      if (tag) return
                      onOpen?.(s)
                    }}
                    onDragOver={(e) => {
                      if (!canReorder || !draggingId) return
                      e.preventDefault()
                      e.dataTransfer.dropEffect = 'move'
                      if (dropTargetId !== s.id) setDropTargetId(s.id)
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget)) {
                        setDropTargetId((cur) => (cur === s.id ? null : cur))
                      }
                    }}
                    onDrop={(e) => {
                      if (!canReorder) return
                      e.preventDefault()
                      const draggedId =
                        e.dataTransfer.getData('application/x-scenario-id') ||
                        e.dataTransfer.getData('text/plain')
                      setDropTargetId(null)
                      setDraggingId(null)
                      if (!draggedId || draggedId === s.id || draggedId.startsWith('folder:')) return
                      onReorder(draggedId, s.id)
                    }}
                  >
                    <td className="px-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() => onToggleSelect(s.id)}
                        className="h-4 w-4 rounded border-surface-border accent-brand"
                        onMouseDown={(e) => e.stopPropagation()}
                      />
                    </td>
                    <td className="px-1 py-2.5 hidden sm:table-cell">
                      <button
                        type="button"
                        draggable
                        data-drag-handle="scenario"
                        title={
                          canReorder
                            ? 'Drag atas/bawah untuk ubah urutan · drop ke folder di sidebar untuk pindah fitur'
                            : 'Drag ke feature folder di sidebar'
                        }
                        aria-label="Drag case"
                        className="inline-flex items-center justify-center p-1 rounded text-ink-subtle cursor-grab active:cursor-grabbing hover:bg-surface-muted hover:text-ink"
                        onClick={(e) => e.preventDefault()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onDragStart={(e) => {
                          e.stopPropagation()
                          e.dataTransfer.setData('application/x-scenario-id', s.id)
                          e.dataTransfer.setData('text/plain', s.id)
                          e.dataTransfer.effectAllowed = 'move'
                          setDraggingId(s.id)
                          document.body.classList.add('scenario-dragging')
                        }}
                        onDragEnd={() => {
                          setDraggingId(null)
                          setDropTargetId(null)
                          document.body.classList.remove('scenario-dragging')
                        }}
                      >
                        <GripVertical size={14} />
                      </button>
                    </td>
                    <td className="px-2 sm:px-3 py-2.5 min-w-0 w-full max-w-0">
                      <div className="text-left group min-w-0 overflow-hidden">
                        <div className="flex items-center gap-2 min-w-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onToggleFavorite?.(s.id)
                            }}
                            className={`-m-1.5 p-1.5 rounded shrink-0 ${s.isFavorite ? 'text-amber-500' : 'text-ink-subtle hover:text-amber-500'}`}
                            title="Favorite"
                            aria-label="Favorite"
                            aria-pressed={!!s.isFavorite}
                          >
                            <Star size={14} fill={s.isFavorite ? 'currentColor' : 'none'} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpen(s)}
                            onDoubleClick={(e) => {
                              e.preventDefault()
                              e.stopPropagation()
                              onEdit?.(s)
                            }}
                            className="font-medium text-ink group-hover:text-brand truncate text-left max-w-full block"
                            title="Open · double-click to edit"
                          >
                            {s.name}
                          </button>
                        </div>
                        {s.scenarioCode ? (
                          <p className="text-[10px] font-mono text-brand truncate mt-0.5 pl-6 max-w-full">
                            {s.scenarioCode}
                          </p>
                        ) : null}
                        {/* Meta under title: severity + folder (compact / mobile) */}
                        <div
                          className={`mt-1 pl-6 max-w-full min-w-0 flex flex-wrap items-center gap-1.5 ${
                            compact ? '' : 'md:hidden'
                          }`}
                          data-row-action
                          onClick={(e) => e.stopPropagation()}
                        >
                          <SeverityBadge priority={s.priority} className="shrink-0" />
                          <PolarityBadge polarity={s.polarity} className="shrink-0" />
                          <FolderMovePicker
                            folderOptions={folderOptions}
                            currentFolderId={s.folderId || s.folder?.id || null}
                            onSelect={(folderId) => onMoveRequest?.(s.id, folderId)}
                            variant="chip"
                            chipLabel={s.folder?.name || 'No folder'}
                            align="left"
                            className="max-w-[min(100%,12rem)]"
                          />
                        </div>
                        {s.description && !compact ? (
                          <RichTextView
                            value={s.description}
                            as="p"
                            className="text-[11px] text-ink-muted truncate max-w-[11rem] sm:max-w-xs xl:max-w-md mt-0.5 pl-6"
                          />
                        ) : null}
                        {s.url && !compact ? (
                          <p className="text-[11px] text-ink-subtle truncate max-w-[11rem] sm:max-w-xs xl:max-w-md mt-0.5 pl-6">
                            {s.url}
                          </p>
                        ) : null}
                      </div>
                    </td>
                    <td
                      className={`px-3 py-2.5 text-ink-muted max-w-[11rem] ${
                        compact ? 'hidden' : 'hidden md:table-cell'
                      }`}
                    >
                      <FolderMovePicker
                        folderOptions={folderOptions}
                        currentFolderId={s.folderId || s.folder?.id || null}
                        onSelect={(folderId) => onMoveRequest?.(s.id, folderId)}
                        variant="chip"
                        chipLabel={s.folder?.name || 'No folder'}
                        align="left"
                        className="max-w-full"
                      />
                    </td>
                    <td
                      className={`px-3 py-2.5 text-ink-muted tabular-nums ${
                        compact ? 'hidden' : 'hidden sm:table-cell'
                      }`}
                    >
                      {s.stepCount ?? s.steps ?? 0}
                    </td>
                    <td className={`px-2 sm:px-3 py-2.5 ${compact ? 'hidden' : 'hidden md:table-cell'}`}>
                      <SeverityBadge priority={s.priority} />
                    </td>
                    <td className={`px-2 sm:px-3 py-2.5 ${compact ? 'hidden' : 'hidden md:table-cell'}`}>
                      <PolarityBadge polarity={s.polarity} />
                    </td>
                    <td
                      className={`px-2 py-2.5 ${compact ? 'hidden' : 'hidden lg:table-cell'}`}
                    >
                      <LastResultBadge result={s.lastResult} />
                    </td>
                    <td
                      className="px-1.5 sm:px-2 py-2.5 overflow-visible"
                      data-row-action
                      onClick={(e) => e.stopPropagation()}
                    >
                      {readOnly ? (
                        <span className="text-[10px] text-ink-subtle px-1">View</span>
                      ) : (
                        <RowActions
                          s={s}
                          folderOptions={folderOptions}
                          onOpen={onOpen}
                          onEdit={onEdit}
                          onDuplicate={onDuplicate}
                          onDelete={onDelete}
                          onMoveRequest={onMoveRequest}
                        />
                      )}
                    </td>
                  </tr>
                )
              })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export function flattenFolderOptions(tree, prefix = '') {
  const out = []
  for (const node of tree || []) {
    const label = prefix ? `${prefix} / ${node.name}` : node.name
    out.push({ id: node.id, label })
    out.push(...flattenFolderOptions(node.children || [], label))
  }
  return out
}
