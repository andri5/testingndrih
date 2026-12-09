import { useEffect, useMemo, useRef, useState } from 'react'
import { FIELD_RULES } from '../utils/validation'
import { createPortal } from 'react-dom'
import { FolderInput, Folder, Search, Check, X } from 'lucide-react'

/**
 * Eyecatching folder move control: branded trigger + searchable picker.
 * Mobile: bottom sheet. Desktop: anchored popover.
 * onSelect(folderId | null) — null = No folder / unfiled.
 */
export default function FolderMovePicker({
  folderOptions = [],
  currentFolderId = null,
  onSelect,
  disabled = false,
  /** button | chip | icon */
  variant = 'button',
  chipLabel,
  className = '',
  align = 'right',
  stopRowClick = true,
}) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [isMobile, setIsMobile] = useState(false)
  const rootRef = useRef(null)
  const panelRef = useRef(null)
  const searchRef = useRef(null)

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener?.('change', sync)
    return () => mq.removeEventListener?.('change', sync)
  }, [])

  useEffect(() => {
    if (!open) return undefined
    const onDoc = (e) => {
      const t = e.target
      if (rootRef.current?.contains(t) || panelRef.current?.contains(t)) return
      setOpen(false)
      setQ('')
    }
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false)
        setQ('')
      }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    const t = setTimeout(() => searchRef.current?.focus(), 40)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
      clearTimeout(t)
    }
  }, [open])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return folderOptions
    return folderOptions.filter((f) => String(f.label || '').toLowerCase().includes(term))
  }, [folderOptions, q])

  const stop = (e) => {
    if (stopRowClick) {
      e.stopPropagation()
      e.preventDefault?.()
    }
  }

  const close = () => {
    setOpen(false)
    setQ('')
  }

  const pick = (folderId) => {
    onSelect?.(folderId)
    close()
  }

  const trigger =
    variant === 'chip' ? (
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          stop(e)
          if (disabled) return
          setOpen((v) => !v)
        }}
        onMouseDown={stop}
        className={`inline-flex max-w-full min-w-0 items-center gap-1 rounded-md border border-brand/25 bg-brand-soft px-1.5 py-1 text-[11px] font-semibold text-brand hover:bg-teal-100/90 disabled:opacity-40 ${className}`}
        title="Pindah ke feature folder"
        aria-label="Pindah ke feature folder"
        aria-expanded={open}
      >
        <Folder size={11} className="shrink-0" />
        <span className="truncate">{chipLabel || 'No folder'}</span>
      </button>
    ) : variant === 'icon' ? (
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          stop(e)
          if (disabled) return
          setOpen((v) => !v)
        }}
        onMouseDown={stop}
        className={`inline-flex items-center justify-center min-h-10 min-w-10 rounded-lg border border-brand/30 bg-brand-soft text-brand hover:bg-teal-100 disabled:opacity-40 ${className}`}
        title="Pindah ke feature folder"
        aria-label="Pindah ke feature folder"
        aria-expanded={open}
      >
        <FolderInput size={15} />
      </button>
    ) : (
      <button
        type="button"
        disabled={disabled}
        onClick={(e) => {
          stop(e)
          if (disabled) return
          setOpen((v) => !v)
        }}
        onMouseDown={stop}
        className={`inline-flex items-center justify-center gap-1.5 min-h-10 rounded-lg border border-brand/35 bg-brand-soft px-3 py-2 text-xs font-semibold text-brand shadow-sm shadow-brand/10 hover:bg-teal-100 hover:border-brand/50 disabled:opacity-40 ${className}`}
        title="Pindah ke feature folder"
        aria-expanded={open}
      >
        <FolderInput size={14} />
        Pindah
      </button>
    )

  const panelBody = (
    <>
      <div className="flex items-center justify-between gap-2 border-b border-surface-border px-3 py-2.5">
        <p className="text-xs font-semibold text-ink">Pindah ke folder</p>
        <button
          type="button"
          onClick={close}
          className="text-ink-subtle hover:text-ink min-h-9 min-w-9 inline-flex items-center justify-center rounded-md"
          aria-label="Tutup"
        >
          <X size={16} />
        </button>
      </div>
      <div className="px-2.5 pt-2">
        <div className="flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface-muted/50 px-2 py-2">
          <Search size={14} className="text-ink-subtle shrink-0" />
          <input
            ref={searchRef}
            value={q}
            maxLength={FIELD_RULES.search.max}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari folder…"
            className="min-w-0 flex-1 bg-transparent text-sm sm:text-xs text-ink outline-none placeholder:text-ink-subtle"
          />
        </div>
      </div>
      <ul className="max-h-[min(50vh,16rem)] sm:max-h-56 overflow-y-auto p-1.5 mt-1 overscroll-contain">
        <li>
          <button
            type="button"
            role="option"
            aria-selected={currentFolderId == null}
            onClick={() => pick(null)}
            className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-2.5 sm:py-2 text-left text-sm sm:text-xs hover:bg-surface-muted min-h-11 sm:min-h-0 ${
              currentFolderId == null ? 'bg-brand-soft text-brand font-semibold' : 'text-ink'
            }`}
          >
            <Folder size={14} className="shrink-0 opacity-70" />
            <span className="flex-1 truncate">No folder</span>
            {currentFolderId == null ? <Check size={14} className="shrink-0" /> : null}
          </button>
        </li>
        {filtered.length === 0 ? (
          <li className="px-2.5 py-4 text-center text-xs text-ink-muted">Folder tidak ditemukan</li>
        ) : (
          filtered.map((f) => {
            const active = currentFolderId === f.id
            return (
              <li key={f.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => pick(f.id)}
                  className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-2.5 sm:py-2 text-left text-sm sm:text-xs hover:bg-surface-muted min-h-11 sm:min-h-0 ${
                    active ? 'bg-brand-soft text-brand font-semibold' : 'text-ink'
                  }`}
                >
                  <Folder size={14} className="shrink-0 text-brand/80" />
                  <span className="flex-1 truncate" title={f.label}>
                    {f.label}
                  </span>
                  {active ? <Check size={14} className="shrink-0" /> : null}
                </button>
              </li>
            )
          })
        )}
      </ul>
    </>
  )

  const desktopPanel = open && !isMobile && (
    <div
      ref={panelRef}
      className={`absolute z-40 mt-1 w-[min(18rem,calc(100vw-1.5rem))] rounded-xl border border-surface-border bg-surface shadow-xl shadow-black/10 ${
        align === 'left' ? 'left-0' : 'right-0'
      }`}
      role="listbox"
      aria-label="Pilih feature folder"
      onClick={stop}
      onMouseDown={stop}
    >
      {panelBody}
    </div>
  )

  const mobileSheet =
    open &&
    isMobile &&
    createPortal(
      <div className="fixed inset-0 z-[80] flex flex-col justify-end sm:hidden" role="presentation">
        <button
          type="button"
          className="absolute inset-0 bg-black/35"
          aria-label="Tutup picker"
          onClick={close}
        />
        <div
          ref={panelRef}
          className="relative z-[81] mx-0 max-h-[min(75vh,28rem)] overflow-hidden rounded-t-2xl border border-surface-border bg-surface shadow-2xl"
          role="listbox"
          aria-label="Pilih feature folder"
          onClick={stop}
          onMouseDown={stop}
        >
          <div className="flex justify-center pt-2 pb-1">
            <span className="h-1 w-10 rounded-full bg-surface-border" />
          </div>
          {panelBody}
          <div className="h-[max(0.75rem,env(safe-area-inset-bottom))]" />
        </div>
      </div>,
      document.body
    )

  return (
    <div
      ref={rootRef}
      className={`relative inline-flex min-w-0 max-w-full ${variant === 'button' ? 'w-full sm:w-auto' : ''} ${className}`}
      onClick={stop}
      onMouseDown={stop}
    >
      {trigger}
      {desktopPanel}
      {mobileSheet}
    </div>
  )
}
