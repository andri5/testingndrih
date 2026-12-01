import { Fragment, useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Layout from '../components/Layout'
import { Card, Badge, Spinner, Alert, Button } from '../components/ui'
import ExportFormatButton from '../components/ExportFormatButton'
import ShareTestRunModal from '../components/ShareTestRunModal'
import TestRunProgressCounts from '../components/TestRunProgressCounts'
import SeverityBadge from '../components/SeverityBadge'
import { scenarioAPI, testRunAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import StepAttachmentsBlock from '../components/StepAttachmentsBlock'
import toast from 'react-hot-toast'
import {
  ArrowLeft,
  Loader2,
  Lock,
  ClipboardList,
  CheckCircle2,
  XCircle,
  Ban,
  SkipForward,
  Folder,
  X,
  Share2,
  FileSpreadsheet,
  FileText,
  Bug,
  RotateCcw,
} from 'lucide-react'

function groupItemsByFeature(items = []) {
  const map = new Map()
  for (const item of items) {
    const folder = item.scenario?.folder
    const key = item.scenario?.folderId || folder?.id || '__unfiled__'
    const label = folder?.name || 'No folder'
    if (!map.has(key)) map.set(key, { key, label, items: [] })
    map.get(key).items.push(item)
  }
  const groups = [...map.values()]
  groups.sort((a, b) => {
    if (a.key === '__unfiled__') return 1
    if (b.key === '__unfiled__') return -1
    return a.label.localeCompare(b.label, 'id')
  })
  return groups
}

const RESULTS = [
  { value: 'PASSED', label: 'Pass', icon: CheckCircle2, className: 'text-emerald-700 border-emerald-200 bg-emerald-50' },
  { value: 'FAILED', label: 'Fail', icon: XCircle, className: 'text-red-700 border-red-200 bg-red-50' },
  { value: 'BLOCKED', label: 'Blocked', icon: Ban, className: 'text-amber-800 border-amber-200 bg-amber-50' },
  { value: 'SKIPPED', label: 'Skip', icon: SkipForward, className: 'text-ink-muted border-surface-border bg-surface-muted' },
  { value: 'NOT_RUN', label: 'Reset', icon: null, className: 'text-ink-muted border-surface-border' },
]

export default function TestRunDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const [run, setRun] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [closing, setClosing] = useState(false)
  const [error, setError] = useState(null)
  const [notesFor, setNotesFor] = useState(null) // itemId
  const [notes, setNotes] = useState('')
  const [pendingStatus, setPendingStatus] = useState(null)
  const [activeId, setActiveId] = useState(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [steps, setSteps] = useState([])
  const [stepsLoading, setStepsLoading] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [exporting, setExporting] = useState(null)
  const [retestingFailed, setRetestingFailed] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await testRunAPI.getById(id)
      setRun(res.data.run)
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal memuat test run')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const sealed = run?.status === 'CLOSED'
  const isOwner = Boolean(run?.createdById && user?.id && run.createdById === user.id)
  const canEdit = isOwner && !sealed

  const advanceToNextCase = (items, currentItemId) => {
    const flat = groupItemsByFeature(items || []).flatMap((g) => g.items)
    const idx = flat.findIndex((item) => item.id === currentItemId)
    if (idx < 0) return
    const next = flat[idx + 1]
    if (next) {
      setActiveId(next.id)
      setPanelOpen(true)
      return
    }
    toast.success('Case terakhir di run ini — tidak ada berikutnya')
  }

  const applyStatus = async (itemId, status, notesValue = '') => {
    setBusyId(itemId)
    setError(null)
    try {
      const res = await testRunAPI.updateItem(id, itemId, {
        status,
        ...(notesValue ? { notes: notesValue } : {}),
      })
      setRun(res.data.run)
      setNotesFor(null)
      setNotes('')
      setPendingStatus(null)
      toast.success(`Status diubah: ${status}`)
      // Pass / Fail / Blocked / Skip → lanjut case berikutnya (seperti Testiny)
      if (status !== 'NOT_RUN') {
        advanceToNextCase(res.data.run?.items, itemId)
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal update result'
      setError(msg)
      toast.error(msg)
    } finally {
      setBusyId(null)
    }
  }

  const requestStatus = (item, status) => {
    if (!canEdit) return
    if (status === 'FAILED' || status === 'BLOCKED') {
      setNotesFor(item.id)
      setPendingStatus(status)
      setNotes(item.notes || '')
      return
    }
    applyStatus(item.id, status)
  }

  const handleClose = async () => {
    if (!window.confirm('Tutup (seal) test run ini? Result tidak bisa diubah lagi.')) return
    setClosing(true)
    try {
      const res = await testRunAPI.close(id)
      setRun(res.data.run)
      toast.success('Test Run ditutup (sealed)')
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal menutup run'
      setError(msg)
      toast.error(msg)
    } finally {
      setClosing(false)
    }
  }

  const handleExport = async (format) => {
    setExporting(format)
    try {
      const res = await testRunAPI.exportReport(id, format)
      const blob = new Blob([res.data], {
        type:
          format === 'excel'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'application/pdf',
      })
      const disposition = res.headers?.['content-disposition'] || ''
      const match = /filename="?([^"]+)"?/i.exec(disposition)
      const fallback = `test-run-${id.slice(0, 8)}.${format === 'excel' ? 'xlsx' : 'pdf'}`
      const filename = match?.[1] || fallback
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success(format === 'excel' ? 'Excel diunduh' : 'PDF diunduh')
    } catch (err) {
      let msg = 'Gagal export report'
      const data = err.response?.data
      if (data instanceof Blob) {
        try {
          const text = await data.text()
          const parsed = JSON.parse(text)
          msg = parsed.message || msg
        } catch {
          /* keep default */
        }
      } else if (err.response?.data?.message) {
        msg = err.response.data.message
      }
      setError(msg)
      toast.error(msg)
    } finally {
      setExporting(null)
    }
  }

  const startChecklist = async (item) => {
    setBusyId(item.id)
    setError(null)
    try {
      const res = await testRunAPI.startManual(id, item.id)
      if (res.data.run) setRun(res.data.run)
      navigate(`/scenarios/${item.scenarioId}`)
    } catch (err) {
      setError(err.response?.data?.message || 'Gagal mulai checklist')
    } finally {
      setBusyId(null)
    }
  }

  const handleRetest = async (item) => {
    if (!canEdit || item.status === 'NOT_RUN') return
    if (!window.confirm(`Retest "${item.scenario?.name || 'case'}"? Result & notes akan di-reset.`)) {
      return
    }
    setBusyId(item.id)
    setError(null)
    try {
      const res = await testRunAPI.retestItem(id, item.id)
      setRun(res.data.run)
      setNotesFor(null)
      setPendingStatus(null)
      toast.success(`Retest · attempt ${res.data.run?.items?.find((i) => i.id === item.id)?.attemptCount || ''}`)
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal retest'
      setError(msg)
      toast.error(msg)
    } finally {
      setBusyId(null)
    }
  }

  const handleRetestFailed = async () => {
    if (!canEdit) return
    const count = (run?.items || []).filter(
      (i) => i.status === 'FAILED' || i.status === 'BLOCKED'
    ).length
    if (!count) {
      toast.error('Tidak ada case Failed/Blocked')
      return
    }
    if (
      !window.confirm(
        `Retest ${count} case Failed/Blocked? Result & notes mereka akan di-reset.`
      )
    ) {
      return
    }
    setRetestingFailed(true)
    setError(null)
    try {
      const res = await testRunAPI.retestFailed(id)
      setRun(res.data.run)
      setNotesFor(null)
      setPendingStatus(null)
      toast.success(`${count} case siap diuji ulang`)
    } catch (err) {
      const msg = err.response?.data?.message || 'Gagal retest failed'
      setError(msg)
      toast.error(msg)
    } finally {
      setRetestingFailed(false)
    }
  }

  const featureGroups = useMemo(
    () => groupItemsByFeature(run?.items || []),
    [run?.items]
  )

  const activeItem = useMemo(
    () => (run?.items || []).find((item) => item.id === activeId) || null,
    [run, activeId]
  )

  useEffect(() => {
    const items = run?.items || []
    if (!items.length) {
      setActiveId(null)
      return
    }
    setActiveId((prev) => (prev && items.some((item) => item.id === prev) ? prev : items[0].id))
  }, [run])

  useEffect(() => {
    const scenarioId = activeItem?.scenarioId
    if (!scenarioId) {
      setSteps([])
      return undefined
    }
    let cancelled = false
    setStepsLoading(true)
    scenarioAPI
      .getSteps(scenarioId, 0, 200, { skipGlobalErrorRedirect: true })
      .then((res) => {
        if (!cancelled) setSteps(res.data.steps || res.data || [])
      })
      .catch(() => {
        if (!cancelled) setSteps([])
      })
      .finally(() => {
        if (!cancelled) setStepsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [activeItem?.scenarioId])

  if (loading && !run) {
    return (
      <Layout>
        <div className="flex justify-center py-20">
          <Spinner size="lg" />
        </div>
      </Layout>
    )
  }

  if (!run) {
    return (
      <Layout>
        <Alert type="error" message={error || 'Run not found'} />
        <Button className="mt-4" onClick={() => navigate('/test-runs')}>
          Back
        </Button>
      </Layout>
    )
  }

  const p = run.progress || {}
  const failedOrBlockedCount = (run.items || []).filter(
    (i) => i.status === 'FAILED' || i.status === 'BLOCKED'
  ).length

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => navigate('/test-runs')}
              className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-brand mb-2"
            >
              <ArrowLeft size={14} /> Test Runs
            </button>
            <h1 className="text-2xl font-bold text-ink">{run.title}</h1>
            <p className="text-xs text-ink-muted mt-1">
              Case dikelompokkan per feature folder (1 folder = 1 fitur).
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              <Badge variant={sealed ? 'default' : 'primary'}>{run.status}</Badge>
              {run.createdBy?.name || run.createdBy?.email ? (
                <span className="text-xs text-ink-muted">
                  by {run.createdBy?.name || run.createdBy?.email}
                  {!isOwner ? ' · read-only' : ''}
                </span>
              ) : null}
              <TestRunProgressCounts
                progress={p}
                showNotRun
                showPercent
                className="text-xs"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isOwner && (
              <ExportFormatButton
                format="primary"
                icon={Share2}
                onClick={() => setShareOpen(true)}
                title="Share report link"
              >
                Share
              </ExportFormatButton>
            )}
            <ExportFormatButton
              format="excel"
              icon={exporting === 'excel' ? Loader2 : FileSpreadsheet}
              onClick={() => handleExport('excel')}
              disabled={!!exporting}
              className={exporting === 'excel' ? '[&_svg]:animate-spin' : ''}
              title="Download Excel"
            >
              Excel
            </ExportFormatButton>
            <ExportFormatButton
              format="pdf"
              icon={exporting === 'pdf' ? Loader2 : FileText}
              onClick={() => handleExport('pdf')}
              disabled={!!exporting}
              className={exporting === 'pdf' ? '[&_svg]:animate-spin' : ''}
              title="Download PDF"
            >
              PDF
            </ExportFormatButton>
            {canEdit && failedOrBlockedCount > 0 && (
              <ExportFormatButton
                format="html"
                icon={retestingFailed ? Loader2 : RotateCcw}
                onClick={handleRetestFailed}
                disabled={retestingFailed || closing || !!exporting}
                className={retestingFailed ? '[&_svg]:animate-spin' : ''}
                title="Reset Failed/Blocked ke NOT_RUN (+1 attempt)"
              >
                Retest failed ({failedOrBlockedCount})
              </ExportFormatButton>
            )}
            {canEdit && (
              <ExportFormatButton
                format="html"
                icon={closing ? Loader2 : Lock}
                onClick={handleClose}
                disabled={closing || !!exporting || retestingFailed}
                className={closing ? '[&_svg]:animate-spin' : ''}
              >
                Close / Seal
              </ExportFormatButton>
            )}
          </div>
        </div>

        {error && <Alert type="error" message={error} onClose={() => setError(null)} />}

        <div className="mb-1">
          <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
            <div
              className="h-full bg-brand rounded-full transition-all"
              style={{ width: `${p.percentComplete || 0}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] gap-3 items-start">
        <Card>
          <p className="text-xs text-ink-muted mb-3">Klik case untuk hasil dan steps di panel kanan.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-border text-left text-xs uppercase tracking-wider text-ink-subtle">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Test case</th>
                  <th className="py-2 pr-3 hidden md:table-cell">PIC</th>
                  <th className="py-2 pr-3">Result</th>
                  <th className="py-2 text-right" />
                </tr>
              </thead>
              <tbody>
                {featureGroups.map((group) => (
                  <Fragment key={group.key}>
                    <tr className="bg-surface-muted/70">
                      <td colSpan={5} className="py-2 px-1">
                        <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                          <Folder size={14} className="text-brand" />
                          <span>{group.label}</span>
                          <span className="text-ink-subtle font-normal tabular-nums">
                            ({group.items.length} case)
                          </span>
                        </div>
                      </td>
                    </tr>
                    {group.items.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={`border-b border-surface-border/70 align-top cursor-pointer ${
                      activeId === item.id ? 'bg-sky-50/90' : 'hover:bg-surface-muted/40'
                    }`}
                    onClick={() => {
                      setActiveId(item.id)
                      setPanelOpen(true)
                    }}
                  >
                    <td className="py-3 pr-3 text-ink-subtle">{idx + 1}</td>
                    <td className="py-3 pr-3">
                      <p className="font-medium text-ink text-left">{item.scenario?.name}</p>
                      <p className="text-xs text-ink-subtle mt-0.5">
                        {item.scenario?.folder?.name || 'No folder'} ·{' '}
                        {item.scenario?.priority || 'MEDIUM'} · {item.scenario?.caseType || 'Functional'} ·{' '}
                        {item.scenario?.steps ?? 0} steps
                      </p>
                      <span className="inline-flex mt-1 text-[10px] font-semibold tabular-nums px-1.5 py-0.5 rounded border border-surface-border text-ink-muted bg-surface-muted/60">
                        Diuji {item.attemptCount ?? 1}x
                      </span>
                      {item.notes && (
                        <p className="text-xs text-amber-800 mt-1 bg-amber-50 rounded px-2 py-1">
                          Notes: {item.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3 hidden md:table-cell text-xs text-ink-muted">
                      {item.assignee?.name || item.assignee?.email || '—'}
                    </td>
                    <td className="py-3 pr-3">
                      <Badge
                        variant={
                          item.status === 'PASSED'
                            ? 'success'
                            : item.status === 'FAILED'
                              ? 'danger'
                              : item.status === 'BLOCKED' || item.status === 'SKIPPED'
                                ? 'warning'
                                : 'default'
                        }
                      >
                        {item.status}
                      </Badge>
                    </td>
                    <td className="py-3 text-right text-[11px] text-ink-subtle">Panel →</td>
                  </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {activeItem && (
          <>
            {panelOpen && (
              <button
                type="button"
                className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
                aria-label="Tutup panel"
                onClick={() => setPanelOpen(false)}
              />
            )}
            <aside
              className={`${
                panelOpen
                  ? 'fixed inset-y-0 right-0 z-40 w-[min(100%,24rem)]'
                  : 'hidden'
              } lg:static lg:block lg:z-0 lg:w-auto h-[100dvh] lg:h-auto lg:max-h-[calc(100vh-6rem)] lg:sticky lg:top-3 flex flex-col bg-white border border-surface-border lg:rounded-xl shadow-xl lg:shadow-sm overflow-hidden`}
            >
              <div className="shrink-0 px-4 py-3 border-b border-surface-border">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-ink-subtle">
                      {activeItem.scenario?.folder?.name || 'No folder'}
                    </p>
                    <h2 className="text-sm font-semibold text-ink leading-snug line-clamp-2">
                      {activeItem.scenario?.name}
                    </h2>
                    <p className="text-[11px] text-ink-muted mt-1">
                      {activeItem.scenario?.priority || 'MEDIUM'} · {activeItem.scenario?.caseType || 'Functional'} ·{' '}
                      {activeItem.assignee?.name || activeItem.assignee?.email || 'Tanpa PIC'}
                    </p>
                    <p className="text-[11px] text-ink-muted mt-1 tabular-nums">
                      Diuji {activeItem.attemptCount ?? 1}x di run ini
                      {activeItem.lastRetestAt
                        ? ` · retest ${new Date(activeItem.lastRetestAt).toLocaleString('id-ID')}`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="lg:hidden p-1.5 rounded-md text-ink-muted hover:bg-surface-muted"
                    onClick={() => setPanelOpen(false)}
                    aria-label="Tutup"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                      Result
                    </p>
                    {canEdit && activeItem.status !== 'NOT_RUN' && (
                      <button
                        type="button"
                        disabled={busyId === activeItem.id}
                        onClick={() => handleRetest(activeItem)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand disabled:opacity-40"
                        title="Reset ke NOT_RUN dan +1 attempt"
                      >
                        {busyId === activeItem.id ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <RotateCcw size={12} />
                        )}
                        Retest
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {canEdit &&
                      RESULTS.map((r) => {
                        const Icon = r.icon
                        const on = activeItem.status === r.value
                        return (
                          <button
                            key={r.value}
                            type="button"
                            disabled={busyId === activeItem.id}
                            onClick={() => requestStatus(activeItem, r.value)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold disabled:opacity-40 ${r.className} ${
                              on ? 'ring-2 ring-brand' : ''
                            }`}
                          >
                            {Icon ? <Icon size={12} /> : null}
                            {r.label}
                          </button>
                        )
                      })}
                    {!canEdit && <Badge>{activeItem.status}</Badge>}
                  </div>
                  {notesFor === activeItem.id && (
                    <div className="mt-2 space-y-2">
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={3}
                        placeholder="Notes wajib untuk Failed/Blocked"
                        className="w-full text-xs rounded-lg border border-surface-border px-2 py-1.5"
                      />
                      <div className="flex gap-2">
                        <ExportFormatButton
                          format="primary"
                          onClick={() => applyStatus(activeItem.id, pendingStatus, notes)}
                          disabled={!notes.trim() || busyId === activeItem.id}
                        >
                          Simpan {pendingStatus}
                        </ExportFormatButton>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setNotesFor(null)
                            setPendingStatus(null)
                          }}
                        >
                          Batal
                        </Button>
                      </div>
                    </div>
                  )}
                  {activeItem.notes && notesFor !== activeItem.id && (
                    <p className="text-xs text-amber-800 mt-2 bg-amber-50 rounded px-2 py-1">
                      Notes: {activeItem.notes}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                      Steps ({steps.length})
                    </p>
                    <button
                      type="button"
                      disabled={busyId === activeItem.id || !canEdit}
                      onClick={() => startChecklist(activeItem)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-800 disabled:opacity-40"
                    >
                      {busyId === activeItem.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : (
                        <ClipboardList size={12} />
                      )}
                      Checklist
                    </button>
                  </div>
                  {stepsLoading ? (
                    <div className="flex justify-center py-6">
                      <Spinner size="sm" />
                    </div>
                  ) : steps.length === 0 ? (
                    <p className="text-xs text-ink-muted">Belum ada step.</p>
                  ) : (
                    <ol className="space-y-2">
                      {steps.map((step, i) => (
                        <li
                          key={step.id || i}
                          className="rounded-lg border border-surface-border bg-surface-muted/40 px-2.5 py-2"
                        >
                          <div>
                            <span className="text-[10px] font-mono text-ink-subtle mr-1.5">
                              {step.stepNumber ?? i + 1}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 mr-1.5">
                              {step.type}
                            </span>
                            <span className="text-xs text-ink">
                              {step.description || '(tanpa deskripsi)'}
                            </span>
                          </div>
                          {activeItem?.scenarioId ? (
                            <StepAttachmentsBlock
                              scenarioId={activeItem.scenarioId}
                              stepId={step.id}
                              attachments={step.attachments || []}
                              onChanged={async () => {
                                const res = await scenarioAPI.getSteps(activeItem.scenarioId, 0, 200)
                                setSteps(res.data.steps || res.data || [])
                              }}
                              compact
                            />
                          ) : null}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            </aside>
          </>
        )}
        </div>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle inline-flex items-center gap-1.5">
              <Bug size={14} className="text-brand" />
              Related bugs ({(run.issues || []).length})
            </p>
            <button
              type="button"
              onClick={() => navigate('/issues')}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Open Bugs →
            </button>
          </div>
          {(run.issues || []).length === 0 ? (
            <p className="text-sm text-ink-muted">
              Belum ada bug terkait case di run ini. Bug dari Fail/Blocked atau menu Bugs akan muncul di sini, Share, PDF, dan Excel.
            </p>
          ) : (
            <ul className="space-y-2">
              {(run.issues || []).map((issue) => (
                <li
                  key={issue.id}
                  className="rounded-lg border border-surface-border bg-surface-muted/40 px-3 py-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{issue.title}</p>
                      {issue.scenario?.name && (
                        <p className="text-xs text-ink-subtle mt-0.5">
                          Case: {issue.scenario.name}
                          {issue.stepNumber != null ? ` · step ${issue.stepNumber}` : ''}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <SeverityBadge severity={issue.severity} />
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded border border-surface-border text-ink-muted">
                        {String(issue.status || '').replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <ShareTestRunModal runId={id} open={shareOpen} onClose={() => setShareOpen(false)} />
    </Layout>
  )
}
