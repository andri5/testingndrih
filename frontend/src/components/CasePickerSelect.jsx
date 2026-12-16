import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, ChevronDown, Search, X } from 'lucide-react'

const NO_FOLDER_KEY = '__nofolder__'

function groupScenarios(scenarios = []) {
  const map = new Map()
  for (const s of scenarios) {
    const folder = s.folder
    const key = folder?.id || NO_FOLDER_KEY
    const label = folder?.name || 'No folder'
    if (!map.has(key)) map.set(key, { key, label, items: [] })
    map.get(key).items.push(s)
  }
  const groups = [...map.values()]
  groups.sort((a, b) => {
    if (a.key === NO_FOLDER_KEY) return 1
    if (b.key === NO_FOLDER_KEY) return -1
    return a.label.localeCompare(b.label, 'id')
  })
  for (const g of groups) {
    g.items.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'id'))
  }
  return groups
}

/**
 * Searchable, folder-grouped picker for linking a bug to a test case.
 * Custom dropdown (not a native select) so long case lists stay usable.
 */
export default function CasePickerSelect({
  value,
  onChange,
  scenarios = [],
  placeholder = '— Tidak dilink —',
  disabled = false,
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const ref = useRef(null)
  const inputRef = useRef(null)

  const selected = useMemo(
    () => scenarios.find((s) => s.id === value) || null,
    [scenarios, value]
  )

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const t = setTimeout(() => inputRef.current?.focus(), 0)
    return () => clearTimeout(t)
  }, [open])

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = q
      ? scenarios.filter((s) => {
          const hay = [s.name, s.scenarioCode, s.folder?.name]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          return hay.includes(q)
        })
      : scenarios
    return groupScenarios(filtered)
  }, [scenarios, query])

  const flatFiltered = useMemo(() => groups.flatMap((g) => g.items), [groups])
  const showUnlink =
    !query.trim() || placeholder.toLowerCase().includes(query.trim().toLowerCase())
  const showEmpty = groups.length === 0 && (query.trim() !== '' || !showUnlink)

  const pick = (next) => {
    onChange(next)
    setOpen(false)
  }

  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (open) {
            setOpen(false)
            return
          }
          setQuery('')
          setOpen(true)
        }}
        className={`inline-flex w-full items-center justify-between gap-2 rounded-lg border bg-surface px-2.5 py-2 text-left text-sm transition-colors hover:border-brand/40 focus:outline-none focus:ring-1 focus:ring-brand focus:border-brand disabled:opacity-60 disabled:cursor-not-allowed ${
          open ? 'border-brand ring-1 ring-brand' : 'border-surface-border'
        }`}
      >
        {selected ? (
          <span className="flex min-w-0 items-center gap-2">
            {selected.scenarioCode && (
              <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                {selected.scenarioCode}
              </span>
            )}
            <span className="truncate text-ink">{selected.name}</span>
          </span>
        ) : (
          <span className="truncate text-ink-subtle">{placeholder}</span>
        )}
        <ChevronDown
          size={14}
          className={`shrink-0 text-ink-subtle transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-surface-border bg-surface shadow-lg">
          <div className="border-b border-surface-border p-2">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-subtle"
              />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  if (query.trim() && flatFiltered.length === 1) pick(flatFiltered[0].id)
                }}
                placeholder="Cari case (nama / kode / folder)…"
                aria-label="Cari case"
                className="w-full rounded-md border border-surface-border bg-surface py-1.5 pl-8 pr-8 text-xs text-ink outline-none focus:border-brand focus:ring-1 focus:ring-brand"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-ink-subtle hover:bg-surface-muted hover:text-ink"
                  aria-label="Hapus pencarian"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
            {showUnlink && (
              <li role="option" aria-selected={!value}>
                <button
                  type="button"
                  onClick={() => pick('')}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium transition-colors ${
                    !value
                      ? 'bg-brand-soft text-brand-ink'
                      : 'text-ink-muted hover:bg-surface-muted'
                  }`}
                >
                  <span>{placeholder}</span>
                  {!value && <Check size={13} className="shrink-0 text-brand" />}
                </button>
              </li>
            )}

            {groups.map((group) => (
              <li key={group.key}>
                <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                  {group.label} ({group.items.length})
                </p>
                <ul>
                  {group.items.map((s) => {
                    const isSelected = s.id === value
                    return (
                      <li key={s.id} role="option" aria-selected={isSelected}>
                        <button
                          type="button"
                          onClick={() => pick(s.id)}
                          className={`flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                            isSelected
                              ? 'bg-brand-soft text-brand-ink'
                              : 'text-ink hover:bg-surface-muted'
                          }`}
                        >
                          <span className="min-w-0">
                            {s.scenarioCode && (
                              <span className="mr-1.5 font-mono text-[10px] font-semibold text-ink-subtle">
                                {s.scenarioCode}
                              </span>
                            )}
                            <span className="font-medium">{s.name}</span>
                          </span>
                          {isSelected && (
                            <Check size={13} className="mt-0.5 shrink-0 text-brand" />
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </li>
            ))}

            {showEmpty && (
              <li className="px-3 py-4 text-center text-xs text-ink-subtle">
                Tidak ada case yang cocok.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
