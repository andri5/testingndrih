import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout'
import { issueAPI, scenarioAPI } from '../services/api'
import toast from 'react-hot-toast'
import { Archive, Bug, Plus, RefreshCw, Search, SquareKanban, List, X, CheckCircle2 } from 'lucide-react'
import ShareBugModal from '../components/ShareBugModal'
import AddToProjectModal from '../components/tasks/AddToProjectModal'
import IssueBoard from '../components/issues/IssueBoard'
import IssueDetailModal from '../components/issues/IssueDetailModal'
import IssueCreateModal from '../components/issues/IssueCreateModal'
import IssueListItem from '../components/issues/IssueListItem'
import { filesFromClipboardOrDrop } from '../utils/clipboardFiles'
import { ATTACHMENT_ACCEPT } from '../utils/attachments'
import { SEVERITY_LEVELS } from '../constants/severity'
import { ISSUE_STATUSES } from '../constants/issueStatus'
import { groupIssuesByStatus, issueKey, moveIssueLocally } from '../utils/issueBoard'
import { useAuthStore } from '../store/authStore'
import ActionTip from '../components/ActionTip'
import { canMutateBugs } from '../constants/roles'
import PageSubtitle from '../components/PageSubtitle'

const SEVERITY_OPTIONS = SEVERITY_LEVELS
const DEFAULT_COUNTS = { OPEN: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 }
const VIEW_STORAGE_KEY = 'bugs.view'
/** Realtime-ish refresh: developers resolve shared bugs from their own page, so poll quietly. */
const POLL_INTERVAL_MS = 15000
/** How long a freshly resolved card stays highlighted on the board. */
const HIGHLIGHT_MS = 8000
const SELECT_CLASS =
  'min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-xs text-ink'

function readStoredView() {
  try {
    return localStorage.getItem(VIEW_STORAGE_KEY) === 'list' ? 'list' : 'board'
  } catch {
    return 'board'
  }
}

/**
 * Bug Management — Jira-style board (drag & drop) with a List view toggle,
 * filters, bug detail drawer and a create modal.
 */
export default function IssuesPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWriteBugs = canMutateBugs(user?.role)
  const extraFileRef = useRef(null)
  const [searchParams, setSearchParams] = useSearchParams()

  const [view, setView] = useState(readStoredView)
  const [issues, setIssues] = useState([])
  const [counts, setCounts] = useState(DEFAULT_COUNTS)
  const [archivedCount, setArchivedCount] = useState(0)
  const [assignees, setAssignees] = useState([])
  const [scenarios, setScenarios] = useState([])
  const [loading, setLoading] = useState(true)

  const [searchText, setSearchText] = useState('')
  const [tagText, setTagText] = useState('')
  const [filters, setFilters] = useState({
    q: '',
    tag: '',
    severity: 'ALL',
    source: 'ALL',
    assigneeId: 'ALL',
    status: 'ALL',
    archived: 'active',
  })

  const [detailIssueId, setDetailIssueId] = useState(null)
  const [addToBoardIssue, setAddToBoardIssue] = useState(null)
  const [createStatus, setCreateStatus] = useState(null)
  const [shareIssueId, setShareIssueId] = useState(null)
  const [uploadForIssueId, setUploadForIssueId] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  /** Bugs that just flipped to Resolved while we were polling — flashed on the board. */
  const [solvedHighlightIds, setSolvedHighlightIds] = useState(() => new Set())
  /** Last seen status per issue id, used to detect "developer just resolved this". */
  const prevStatusRef = useRef(new Map())

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, view)
    } catch {
      /* storage unavailable — view toggle still works for this session */
    }
  }, [view])

  // Deep link from the global search palette: /issues?issue=<id>[&archived=archived|all]
  useEffect(() => {
    const issueId = searchParams.get('issue')
    const archived = searchParams.get('archived')
    if (!issueId && !archived) return
    if (issueId) setDetailIssueId(issueId)
    if (archived === 'archived' || archived === 'all') {
      setFilters((f) => ({ ...f, archived }))
    }
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  // Debounce free-text filters (search + label) so typing does not spam the API.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((f) => {
        const q = searchText.trim()
        const tag = tagText.trim()
        if (f.q === q && f.tag === tag) return f
        return { ...f, q, tag }
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchText, tagText])

  const load = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true)
        const params = { limit: 500, sort: view === 'board' ? 'board' : 'recent' }
        if (filters.q) params.q = filters.q
        if (filters.tag) params.tag = filters.tag
        if (filters.severity !== 'ALL') params.severity = filters.severity
        if (filters.source !== 'ALL') params.source = filters.source
        if (filters.assigneeId !== 'ALL') params.assigneeId = filters.assigneeId
        if (view === 'list' && filters.status !== 'ALL') params.status = filters.status
        if (filters.archived !== 'active') params.archived = filters.archived
        const res = await issueAPI.list(params)
        const nextIssues = res.data.issues || []

        // Silent poll only: a developer resolved a shared bug → toast + flash the card.
        const prevStatuses = prevStatusRef.current
        const newlySolved = nextIssues.filter(
          (issue) =>
            issue.status === 'RESOLVED' &&
            prevStatuses.has(issue.id) &&
            prevStatuses.get(issue.id) !== 'RESOLVED'
        )
        if (newlySolved.length > 0) {
          for (const issue of newlySolved) {
            const key = issueKey(issue)
            const who = issue.resolvedByName ? ` oleh ${issue.resolvedByName}` : ''
            toast.success(`${key ? `${key} · ` : ''}${issue.title} sudah Solved${who}`, {
              icon: '✅',
            })
          }
          setSolvedHighlightIds((curr) => {
            const next = new Set(curr)
            newlySolved.forEach((issue) => next.add(issue.id))
            return next
          })
        }
        prevStatusRef.current = new Map(nextIssues.map((issue) => [issue.id, issue.status]))

        setIssues(nextIssues)
        setCounts({ ...DEFAULT_COUNTS, ...(res.data.counts || {}) })
        setArchivedCount(res.data.archivedCount ?? 0)
      } catch {
        if (!silent) toast.error('Gagal memuat issues')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [filters, view]
  )

  useEffect(() => {
    load()
  }, [load])

  // Poll quietly while the tab is visible so bugs resolved from the public share link land on
  // the board by themselves (paused while a modal is open so we never fight the user's edits).
  const pollPaused = Boolean(detailIssueId || createStatus !== null || shareIssueId || previewUrl)
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      if (pollPaused) return
      load({ silent: true })
    }
    const timer = setInterval(tick, POLL_INTERVAL_MS)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [load, pollPaused])

  // Clear the "just solved" flash a few seconds after the latest transition.
  useEffect(() => {
    if (solvedHighlightIds.size === 0) return undefined
    const timer = setTimeout(() => setSolvedHighlightIds(new Set()), HIGHLIGHT_MS)
    return () => clearTimeout(timer)
  }, [solvedHighlightIds])

  useEffect(() => {
    let cancelled = false
    issueAPI
      .assignees()
      .then((res) => {
        if (!cancelled) setAssignees(res.data.assignees || [])
      })
      .catch(() => {
        /* assignee dropdown simply stays empty */
      })
    const loadScenarios = async () => {
      try {
        const all = []
        const take = 500
        let skip = 0
        for (let page = 0; page < 10; page += 1) {
          const res = await scenarioAPI.getAll(skip, take)
          const batch = res.data?.scenarios || []
          all.push(...batch)
          const total = res.data?.pagination?.total ?? all.length
          skip += batch.length
          if (!batch.length || skip >= total) break
        }
        if (!cancelled) setScenarios(all)
      } catch {
        /* case dropdown simply stays empty */
      }
    }
    loadScenarios()
    return () => {
      cancelled = true
    }
  }, [])

  const columns = useMemo(() => groupIssuesByStatus(issues), [issues])

  const filtersActive =
    Boolean(filters.q || filters.tag) ||
    filters.severity !== 'ALL' ||
    filters.source !== 'ALL' ||
    filters.assigneeId !== 'ALL' ||
    filters.archived !== 'active' ||
    (view === 'list' && filters.status !== 'ALL')

  const clearFilters = () => {
    setSearchText('')
    setTagText('')
    setFilters({
      q: '',
      tag: '',
      severity: 'ALL',
      source: 'ALL',
      assigneeId: 'ALL',
      status: 'ALL',
      archived: 'active',
    })
  }

  /** Hide a closed bug from the board/list; reopening it unarchives automatically. */
  const handleArchive = async (issue) => {
    const next = !issue.archivedAt
    try {
      await issueAPI.update(issue.id, { archived: next })
      toast.success(next ? 'Bug diarsipkan' : 'Arsip dibatalkan')
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengarsipkan bug')
    }
  }

  /** Bulk archive every Closed bug so the board does not pile up. */
  const handleArchiveClosed = async () => {
    const closedCount = counts.CLOSED ?? 0
    if (!closedCount || !canWriteBugs) return
    if (
      !window.confirm(
        `Arsipkan ${closedCount} bug berstatus Closed? Bug arsip tidak tampil di papan sampai filter "Arsip" dipilih.`
      )
    ) {
      return
    }
    try {
      const res = await issueAPI.archiveClosed()
      const archived = res.data?.archived ?? closedCount
      toast.success(`${archived} bug diarsipkan`)
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal mengarsipkan bug')
    }
  }

  const handleMove = async (payload) => {
    const moved = issues.find((i) => i.id === payload.issueId)
    if (!moved) return
    const fromStatus = moved.status
    const prevIssues = issues
    const prevCounts = counts

    // Optimistic: move the card + adjust column counters right away.
    setIssues((prev) => moveIssueLocally(prev, payload))
    if (fromStatus !== payload.status) {
      setCounts((prev) => ({
        ...prev,
        [fromStatus]: Math.max(0, (prev[fromStatus] ?? 0) - 1),
        [payload.status]: (prev[payload.status] ?? 0) + 1,
      }))
    }

    try {
      const res = await issueAPI.move(payload.issueId, {
        status: payload.status,
        beforeId: payload.beforeId,
        afterId: payload.afterId,
      })
      const updated = res.data?.issue
      if (updated) {
        setIssues((prev) => prev.map((i) => (i.id === updated.id ? { ...i, ...updated } : i)))
      }
      // Dragging an archived bug out of Closed unarchives it server-side.
      if (updated && filters.archived !== 'active' && fromStatus !== payload.status) load()
    } catch (err) {
      setIssues(prevIssues)
      setCounts(prevCounts)
      toast.error(err.response?.data?.message || 'Gagal memindahkan bug')
    }
  }

  const handleStatusChange = async (issueId, status) => {
    try {
      const res = await issueAPI.update(issueId, { status })
      const updated = res.data?.issue
      if (updated) {
        setIssues((prev) => prev.map((i) => (i.id === updated.id ? { ...i, ...updated } : i)))
      }
      toast.success('Status diperbarui')
      load()
    } catch {
      toast.error('Gagal update status')
    }
  }

  const handleDeleteAttachment = async (issueId, attachmentId) => {
    try {
      await issueAPI.deleteAttachment(issueId, attachmentId)
      toast.success('Attachment dihapus')
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal hapus attachment')
    }
  }

  const handleUploadClick = (issueId) => {
    setUploadForIssueId(issueId)
    extraFileRef.current?.click()
  }

  const handleExtraUpload = async (e) => {
    const files = [...(e.target.files || [])]
    if (!uploadForIssueId || files.length === 0) return
    try {
      await issueAPI.uploadAttachments(uploadForIssueId, files)
      toast.success('Attachment ditambahkan')
      setUploadForIssueId(null)
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal upload')
    } finally {
      e.target.value = ''
    }
  }

  const handleIssueListPaste = async (e) => {
    if (!uploadForIssueId) return
    const files = filesFromClipboardOrDrop(e)
    if (!files.length) return
    e.preventDefault()
    e.stopPropagation()
    try {
      await issueAPI.uploadAttachments(uploadForIssueId, files)
      toast.success(files.length > 1 ? `${files.length} gambar diunggah` : 'Screenshot diunggah')
      setUploadForIssueId(null)
      await load()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gagal upload')
    }
  }

  return (
    <Layout>
      <div className="space-y-5 animate-fade-in">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-ink flex items-center gap-2">
              <Bug size={22} className="text-brand" />
              Bug Management
            </h1>
            <PageSubtitle>
              {canWriteBugs
                ? 'Papan bug gaya **Jira**: geser kartu untuk ubah status, klik kartu untuk detail, atau pakai **+** di kolom untuk menambah cepat.'
                : 'Mode Viewer: kamu bisa **melihat papan dan detail bug**, tapi tidak bisa menggeser atau mengubahnya.'}
            </PageSubtitle>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-lg border border-surface-border bg-surface p-0.5"
              role="group"
              aria-label="Tampilan bug"
            >
              <button
                type="button"
                onClick={() => setView('board')}
                aria-pressed={view === 'board'}
                className={`inline-flex items-center gap-1.5 min-h-9 px-3 rounded-md text-xs font-semibold transition-colors ${
                  view === 'board' ? 'bg-brand text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <SquareKanban size={14} /> Board
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                aria-pressed={view === 'list'}
                className={`inline-flex items-center gap-1.5 min-h-9 px-3 rounded-md text-xs font-semibold transition-colors ${
                  view === 'list' ? 'bg-brand text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <List size={14} /> List
              </button>
            </div>
            <button
              type="button"
              onClick={() => load()}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm border border-surface-border bg-surface hover:bg-surface-muted text-ink"
              title="Muat ulang (papan juga refresh otomatis tiap 15 detik)"
            >
              <RefreshCw size={14} /> Refresh
            </button>
            {canWriteBugs ? (
              <ActionTip tipId="bugs.create">
                <button
                  type="button"
                  onClick={() => setCreateStatus('OPEN')}
                  className="inline-flex items-center gap-1.5 min-h-10 rounded-lg bg-brand hover:bg-brand-hover text-white text-sm font-semibold px-3.5 py-2 shadow-sm shadow-brand/20 transition-colors"
                >
                  <Plus size={15} /> Buat bug
                </button>
              </ActionTip>
            ) : null}
          </div>
        </div>

        <div className="linear-card p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[12rem]">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-subtle" />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari judul / deskripsi…"
              className="w-full min-h-10 rounded-lg border border-surface-border bg-surface pl-8 pr-2.5 py-2 text-xs text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
              aria-label="Cari bug"
            />
          </div>
          <select
            value={filters.severity}
            onChange={(e) => setFilters((f) => ({ ...f, severity: e.target.value }))}
            className={SELECT_CLASS}
            aria-label="Filter severity"
          >
            <option value="ALL">Semua severity</option>
            {SEVERITY_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={filters.source}
            onChange={(e) => setFilters((f) => ({ ...f, source: e.target.value }))}
            className={SELECT_CLASS}
            aria-label="Filter sumber"
          >
            <option value="ALL">Semua sumber</option>
            <option value="MANUAL">Manual</option>
            <option value="AUTO">Otomatis (dari Run)</option>
          </select>
          <select
            value={filters.assigneeId}
            onChange={(e) => setFilters((f) => ({ ...f, assigneeId: e.target.value }))}
            className={SELECT_CLASS}
            aria-label="Filter assignee"
          >
            <option value="ALL">Semua assignee</option>
            {assignees.map((u) => (
              <option key={u.id} value={u.id}>{u.name || u.email}</option>
            ))}
          </select>
          <select
            value={filters.archived}
            onChange={(e) => setFilters((f) => ({ ...f, archived: e.target.value }))}
            className={SELECT_CLASS}
            aria-label="Filter arsip"
          >
            <option value="active">Bug aktif</option>
            <option value="archived">Arsip ({archivedCount})</option>
            <option value="all">Aktif + arsip</option>
          </select>
          {view === 'list' ? (
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className={SELECT_CLASS}
              aria-label="Filter status"
            >
              <option value="ALL">Semua status</option>
              {ISSUE_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
            </select>
          ) : null}
          <input
            value={tagText}
            onChange={(e) => setTagText(e.target.value)}
            placeholder="Filter label…"
            className="min-h-10 w-32 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-xs text-ink focus:ring-1 focus:ring-brand focus:border-brand outline-none"
            aria-label="Filter label"
          />
          {(counts.RESOLVED ?? 0) > 0 ? (
            <button
              type="button"
              onClick={() => {
                setView('list')
                setFilters((f) => ({ ...f, status: 'RESOLVED' }))
              }}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-lg text-xs font-semibold border border-[#10B981]/45 bg-[#ECFDF5] text-[#065F46] hover:bg-[#D1FAE5]"
              title="Developer menandai bug ini sudah diperbaiki — buka daftar untuk verifikasi QA"
            >
              <CheckCircle2 size={13} /> {counts.RESOLVED} Solved · perlu verifikasi
            </button>
          ) : null}
          {canWriteBugs && filters.archived === 'active' && (counts.CLOSED ?? 0) > 0 ? (
            <button
              type="button"
              onClick={handleArchiveClosed}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-lg text-xs font-semibold border border-surface-border bg-surface text-ink hover:bg-surface-muted"
              title="Sembunyikan semua bug Closed ke arsip"
            >
              <Archive size={13} /> Arsipkan {counts.CLOSED} Closed
            </button>
          ) : null}
          {filtersActive ? (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 min-h-10 px-2.5 rounded-lg text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted"
            >
              <X size={13} /> Reset
            </button>
          ) : null}
        </div>

        {view === 'board' ? (
          <div className="linear-card p-3">
            {loading && issues.length === 0 ? (
              <p className="text-sm text-ink-muted py-10 text-center">Memuat…</p>
            ) : (
              <IssueBoard
                columns={columns}
                counts={counts}
                canWrite={canWriteBugs}
                onMove={handleMove}
                onOpenIssue={(issue) => setDetailIssueId(issue.id)}
                onAddToColumn={(status) => setCreateStatus(status)}
                highlightIds={solvedHighlightIds}
              />
            )}
          </div>
        ) : (
          <div className="linear-card p-4">
            {loading ? (
              <p className="text-sm text-ink-muted py-8 text-center">Memuat…</p>
            ) : issues.length === 0 ? (
              <p className="text-sm text-ink-muted py-8 text-center">Belum ada issue.</p>
            ) : (
              <div className="space-y-2 max-h-[70vh] overflow-y-auto" onPaste={handleIssueListPaste}>
                {issues.map((issue) => (
                  <IssueListItem
                    key={issue.id}
                    issue={issue}
                    canWrite={canWriteBugs}
                    onOpenDetail={(item) => setDetailIssueId(item.id)}
                    onStatusChange={handleStatusChange}
                    onShare={(id) => setShareIssueId(id)}
                    onUploadClick={handleUploadClick}
                    onArchive={handleArchive}
                    onDeleteAttachment={handleDeleteAttachment}
                    onPreview={setPreviewUrl}
                    onOpenScenario={(scenarioId) => navigate(`/scenarios/${scenarioId}`)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <input
        ref={extraFileRef}
        type="file"
        accept={ATTACHMENT_ACCEPT}
        multiple
        className="hidden"
        onChange={handleExtraUpload}
      />

      <IssueDetailModal
        issueId={detailIssueId}
        open={!!detailIssueId}
        canWrite={canWriteBugs}
        assignees={assignees}
        onClose={() => setDetailIssueId(null)}
        onChanged={() => load()}
        onShare={(id) => setShareIssueId(id)}
        onAddToBoard={(issue) => setAddToBoardIssue(issue)}
      />

      <AddToProjectModal
        open={!!addToBoardIssue}
        issue={addToBoardIssue}
        onClose={() => setAddToBoardIssue(null)}
        onCreated={() => load()}
      />

      <IssueCreateModal
        open={createStatus !== null}
        initialStatus={createStatus || 'OPEN'}
        scenarios={scenarios}
        assignees={assignees}
        onClose={() => setCreateStatus(null)}
        onCreated={() => load()}
      />

      <ShareBugModal
        issueId={shareIssueId}
        open={!!shareIssueId}
        onClose={() => setShareIssueId(null)}
      />

      {previewUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <img
            src={previewUrl}
            alt="Attachment"
            className="max-w-full max-h-[92vh] rounded shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </Layout>
  )
}
