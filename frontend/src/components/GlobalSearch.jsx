import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bug,
  ClipboardList,
  Clock,
  Folder,
  GitBranch,
  Globe,
  Loader2,
  PlayCircle,
  Search,
  Users,
  X,
} from 'lucide-react'
import { searchAPI } from '../services/api'
import { useFolderStore } from '../store/folderStore'
import { useAppI18nStore } from '../store/appI18nStore'
import { looksLikeSqlInjection } from '../utils/sqlInjectionGuard'
import { sanitizeFieldInput, validateField } from '../utils/validation'

const DEBOUNCE_MS = 250

/** Result groups in display order (mirrors the backend `groups` keys). */
const GROUP_ORDER = [
  'scenarios',
  'issues',
  'testRuns',
  'folders',
  'chains',
  'environments',
  'schedules',
  'users',
]

const GROUP_ICONS = {
  scenarios: ClipboardList,
  issues: Bug,
  testRuns: PlayCircle,
  folders: Folder,
  chains: GitBranch,
  environments: Globe,
  schedules: Clock,
  users: Users,
}

const COPY = {
  en: {
    trigger: 'Search…',
    open: 'Open global search',
    title: 'Global search',
    placeholder: 'Search cases, bugs, test runs, folders, chains, environments…',
    hint: 'Search everything you can access — no filters applied',
    loading: 'Searching…',
    error: 'Search failed. Please try again.',
    invalidQuery: 'Query contains characters that are not allowed.',
    idleTitle: 'Type to search everything',
    idleHint: 'Cases, bugs (incl. archived), test runs, folders, chains, environments, schedules and users.',
    noResultsTitle: 'No results',
    noResultsHint: 'Try another keyword, a case code or a bug number (BUG-12).',
    archived: 'Archived',
    more: (n) => `+${n} more`,
    groups: {
      scenarios: 'Cases',
      issues: 'Bugs',
      testRuns: 'Test Runs',
      folders: 'Folders',
      chains: 'Chains',
      environments: 'Environments',
      schedules: 'Schedules',
      users: 'Users',
    },
    steps: (n) => `${n} steps`,
    cases: (n) => `${n} cases`,
    schedule: (s) => `${s.frequency}${s.timeOfDay ? ` · ${s.timeOfDay}` : ''}${s.isActive ? '' : ' · paused'}`,
    footerNav: 'navigate',
    footerOpen: 'open',
    footerClose: 'close',
  },
  id: {
    trigger: 'Cari…',
    open: 'Buka pencarian global',
    title: 'Pencarian global',
    placeholder: 'Cari case, bug, test run, folder, chain, environment…',
    hint: 'Cari semua yang bisa kamu akses — tanpa filter',
    loading: 'Mencari…',
    error: 'Pencarian gagal. Coba lagi.',
    invalidQuery: 'Kata kunci mengandung karakter yang tidak diizinkan.',
    idleTitle: 'Ketik untuk mencari apa saja',
    idleHint: 'Case, bug (termasuk arsip), test run, folder, chain, environment, jadwal, dan user.',
    noResultsTitle: 'Tidak ada hasil',
    noResultsHint: 'Coba kata kunci lain, kode case, atau nomor bug (BUG-12).',
    archived: 'Arsip',
    more: (n) => `+${n} lainnya`,
    groups: {
      scenarios: 'Cases',
      issues: 'Bugs',
      testRuns: 'Test Runs',
      folders: 'Folders',
      chains: 'Chains',
      environments: 'Environments',
      schedules: 'Schedules',
      users: 'Users',
    },
    steps: (n) => `${n} langkah`,
    cases: (n) => `${n} case`,
    schedule: (s) => `${s.frequency}${s.timeOfDay ? ` · ${s.timeOfDay}` : ''}${s.isActive ? '' : ' · nonaktif'}`,
    footerNav: 'navigasi',
    footerOpen: 'buka',
    footerClose: 'tutup',
  },
}

/** Root → folder path of ids, so the folder tree can expand the right project. */
function findFolderTrail(nodes, folderId, path = []) {
  for (const node of nodes || []) {
    const next = [...path, node.id]
    if (node.id === folderId) return next
    const found = findFolderTrail(node.children || [], folderId, next)
    if (found) return found
  }
  return null
}

/** Select a folder in the sidebar store and jump to the cases page. */
function openFolderInSidebar(folderId, navigate) {
  const store = useFolderStore.getState()
  const trail = findFolderTrail(store.tree, folderId) || [folderId]
  if (trail.length > 1) store.expandMany(trail.slice(0, -1))
  useFolderStore.setState({ selectedProjectId: trail[0], selectedKey: folderId })
  navigate('/scenarios')
}

/**
 * Global search command palette (Ctrl/Cmd + K).
 * Searches every entity the signed-in user can access and jumps straight to it.
 */
export function GlobalSearch() {
  const navigate = useNavigate()
  const lang = useAppI18nStore((s) => s.lang)
  const copy = COPY[lang] || COPY.en

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [groups, setGroups] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  // Ctrl/Cmd + K toggles the palette from anywhere in the app.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.ctrlKey || event.metaKey)) return
      if (String(event.key).toLowerCase() !== 'k') return
      event.preventDefault()
      setOpen((prev) => !prev)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  // Debounced, guarded search request.
  useEffect(() => {
    if (!open) return undefined
    const term = query.trim()
    if (!term) {
      setGroups(null)
      setLoading(false)
      setError('')
      return undefined
    }
    if (looksLikeSqlInjection(term) || validateField('search', term, { label: 'Search' })) {
      setGroups(null)
      setLoading(false)
      setError(copy.invalidQuery)
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError('')
    const timer = setTimeout(async () => {
      try {
        const res = await searchAPI.global(term)
        if (cancelled) return
        setGroups(res.data?.groups || null)
      } catch (err) {
        if (cancelled) return
        setGroups(null)
        setError(err?.response?.data?.message || copy.error)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, DEBOUNCE_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query, open, copy])

  // Flat list of visible results for arrow-key navigation.
  const flatItems = useMemo(() => {
    if (!groups) return []
    const out = []
    for (const key of GROUP_ORDER) {
      for (const item of groups[key]?.items || []) out.push({ groupKey: key, item })
    }
    return out
  }, [groups])

  useEffect(() => {
    setActiveIndex(0)
  }, [groups])

  useEffect(() => {
    if (!open) return
    const el = listRef.current?.querySelector('[data-active="true"]')
    if (el?.scrollIntoView) el.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, open])

  const openItem = useCallback(
    (groupKey, item) => {
      if (!item?.id) return
      setOpen(false)
      const id = encodeURIComponent(item.id)
      switch (groupKey) {
        case 'scenarios':
          navigate(`/scenarios/${id}`)
          break
        case 'issues':
          navigate(item.archivedAt ? `/issues?issue=${id}&archived=archived` : `/issues?issue=${id}`)
          break
        case 'testRuns':
          navigate(`/test-runs/${id}`)
          break
        case 'folders':
          openFolderInSidebar(item.id, navigate)
          break
        case 'chains':
          navigate(`/chains/${id}`)
          break
        case 'environments':
          navigate('/environments')
          break
        case 'schedules':
          navigate('/scheduler')
          break
        case 'users':
          navigate('/admin')
          break
        default:
          break
      }
    },
    [navigate]
  )

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      return
    }
    if (!flatItems.length) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((i) => (i + 1) % flatItems.length)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((i) => (i - 1 + flatItems.length) % flatItems.length)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      const entry = flatItems[activeIndex] || flatItems[0]
      if (entry) openItem(entry.groupKey, entry.item)
    }
  }

  const handleQueryChange = (value) => {
    setQuery(sanitizeFieldInput('search', value))
  }

  const describeItem = (groupKey, item) => {
    switch (groupKey) {
      case 'scenarios':
        return { title: item.name, badge: item.scenarioCode || null, subtitle: item.folderName || null }
      case 'issues':
        return {
          title: item.title,
          badge: `BUG-${item.number}`,
          subtitle: [item.severity, item.status].filter(Boolean).join(' · '),
          archived: !!item.archivedAt,
        }
      case 'testRuns':
        return { title: item.title, subtitle: copy.cases(item.itemCount ?? 0) }
      case 'folders':
        return { title: item.name, subtitle: copy.cases(item.caseCount ?? 0) }
      case 'chains':
        return { title: item.name, subtitle: copy.steps(item.steps ?? 0) }
      case 'environments':
        return { title: item.name, subtitle: item.baseUrl || null }
      case 'schedules':
        return { title: item.scenarioName || item.frequency, subtitle: copy.schedule(item) }
      case 'users':
        return { title: item.name, badge: item.role || null, subtitle: item.email || null }
      default:
        return { title: item.name || item.title || '' }
    }
  }

  const term = query.trim()
  const hasResults = flatItems.length > 0

  const renderResults = () =>
    GROUP_ORDER.map((key) => {
      const group = groups?.[key]
      const items = group?.items || []
      if (!items.length) return null
      const Icon = GROUP_ICONS[key]
      const total = group.total || items.length
      const rest = Math.max(total - items.length, 0)
      return (
        <div key={key} className="mb-1 last:mb-0">
          <div className="flex items-center gap-2 px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
            <Icon size={12} />
            <span>{copy.groups[key]}</span>
            <span className="ml-auto normal-case tracking-normal">
              {total}
              {rest > 0 ? ` · ${copy.more(rest)}` : ''}
            </span>
          </div>
          {items.map((item) => {
            const index = flatItems.findIndex(
              (entry) => entry.groupKey === key && entry.item.id === item.id
            )
            const active = index === activeIndex
            const meta = describeItem(key, item)
            return (
              <button
                key={`${key}-${item.id}`}
                type="button"
                role="option"
                aria-selected={active}
                data-active={active ? 'true' : 'false'}
                onClick={() => openItem(key, item)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left transition ${
                  active ? 'bg-brand/10 ring-1 ring-brand/30' : 'hover:bg-surface-muted'
                }`}
              >
                <Icon size={14} className="mt-0.5 shrink-0 text-ink-muted" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm text-ink">{meta.title}</span>
                    {meta.badge && (
                      <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                        {meta.badge}
                      </span>
                    )}
                    {meta.archived && (
                      <span className="shrink-0 rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                        {copy.archived}
                      </span>
                    )}
                  </span>
                  {meta.subtitle && (
                    <span className="block truncate text-[11px] text-ink-muted">{meta.subtitle}</span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )
    })

  const renderBody = () => {
    if (error) {
      return (
        <p role="alert" className="px-3 py-8 text-center text-sm text-ink-muted">
          {error}
        </p>
      )
    }
    if (term && loading && !hasResults) {
      return (
        <p className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-ink-muted">
          <Loader2 size={15} className="animate-spin" />
          {copy.loading}
        </p>
      )
    }
    if (!term) {
      return (
        <div className="px-3 py-8 text-center">
          <p className="text-sm text-ink">{copy.idleTitle}</p>
          <p className="mt-1 text-xs text-ink-muted">{copy.idleHint}</p>
        </div>
      )
    }
    if (!hasResults) {
      return (
        <div className="px-3 py-8 text-center">
          <p className="text-sm text-ink">{copy.noResultsTitle}</p>
          <p className="mt-1 text-xs text-ink-muted">{copy.noResultsHint}</p>
        </div>
      )
    }
    return renderResults()
  }

  const kbdClass =
    'rounded border border-surface-border px-1 text-[10px] font-sans text-ink-muted'

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={copy.open}
        title={`${copy.open} (Ctrl+K)`}
        className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-surface-border px-2 text-xs text-ink-muted hover:bg-surface-muted hover:text-ink sm:px-3"
      >
        <Search size={15} />
        <span className="hidden lg:inline">{copy.trigger}</span>
        <kbd className={`hidden md:inline ${kbdClass}`}>Ctrl K</kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[90] flex items-start justify-center bg-black/60 p-3 pt-[8vh] backdrop-blur-sm sm:p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={copy.title}
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-surface-border bg-surface shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-surface-border px-3 py-2.5">
              <Search size={16} className="shrink-0 text-ink-muted" />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={copy.placeholder}
                aria-label={copy.title}
                maxLength={120}
                className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted"
              />
              {loading && <Loader2 size={15} className="animate-spin text-ink-muted" />}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="rounded-md p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
              >
                <X size={16} />
              </button>
            </div>

            <div
              ref={listRef}
              role="listbox"
              aria-label={copy.placeholder}
              className="max-h-[60vh] overflow-y-auto p-2"
            >
              {renderBody()}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border px-3 py-2 text-[11px] text-ink-muted">
              <span className="truncate">{copy.hint}</span>
              <span className="flex shrink-0 items-center gap-3">
                <span>
                  <kbd className={kbdClass}>↑</kbd> <kbd className={kbdClass}>↓</kbd> {copy.footerNav}
                </span>
                <span>
                  <kbd className={kbdClass}>Enter</kbd> {copy.footerOpen}
                </span>
                <span>
                  <kbd className={kbdClass}>Esc</kbd> {copy.footerClose}
                </span>
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default GlobalSearch
