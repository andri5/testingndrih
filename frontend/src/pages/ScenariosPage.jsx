import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  HelpCircle,
  Plus,
  Zap,
  LayoutTemplate,
  FileSpreadsheet,
  SquareKanban,
  Table2,
} from 'lucide-react'
import Layout from '../components/Layout'
import { Card, Button, Alert, Spinner } from '../components/ui'
import ExportFormatButton, { SoftIconBadge } from '../components/ExportFormatButton'
import { ScenarioForm } from '../components/ScenarioForm'
import { ScenarioSearch } from '../components/ScenarioSearch'
import ScenarioRepositoryTable, { flattenFolderOptions } from '../components/ScenarioRepositoryTable'
import FolderMovePicker from '../components/FolderMovePicker'
import { TemplatePickerModal } from '../components/TemplatePickerModal'
import { QuickRecordModal } from '../components/QuickRecordModal'
import { ImportPreviewModal } from '../components/ImportPreviewModal'
import CaseDetailSidePanel from '../components/CaseDetailSidePanel'
import { Tooltip } from '../components/ui'
import ActionTip from '../components/ActionTip'
import { useScenarioStore } from '../store/scenarioStore'
import { useFolderStore } from '../store/folderStore'
import { useAuthStore } from '../store/authStore'
import { canMutateQa } from '../constants/roles'
import { executionAPI, testRunAPI, scenarioAPI } from '../services/api'
import toast from 'react-hot-toast'
import PageSubtitle from '../components/PageSubtitle'
import ScenarioBoard from '../components/cases/ScenarioBoard'
import { CASE_BOARD_GROUPS } from '../constants/caseBoard'
import {
  applyScenarioMove,
  folderLabelFor as caseFolderLabel,
  groupScenarios,
} from '../utils/caseBoard'
const i18n = {
    title: 'Cases',
    subtitle:
      'Semua case tersusun rapi per **project, modul, dan fitur**. Pilih satu untuk melihat detailnya di panel kanan.',
    createScenarioBtn: 'New case',
    createMoreBtn: 'New case',
    selectedCount: (n) => `${n} case${n !== 1 ? 's' : ''} selected`,
    runningBulk: 'Running cases sequentially (headless)...',
    close: 'Close',
    cancel: 'Cancel',
    quickRecordTitle: 'Enter URL → Start. One window records; steps appear in the modal.',
    templatesTitle: 'Create case from ready-made template',
    createBlank: 'Blank case',
    createBlankDesc: 'Form name + URL, steps later',
    createBlankTooltip: 'Create an empty case. Edit steps in the side panel after.',
    quickRecord: 'Quick Record',
    quickRecordDesc: '1 window · steps in modal',
    quickRecordTooltip: 'Capture steps from a real browser window — Stop & Save when done.',
    templates: 'Templates',
    templatesDesc: 'Pre-made templates',
    templatesMenuTooltip: 'Ready-made case templates (Login, E-Commerce, Navigation, Form).',
    importExcel: 'Import Excel',
    importExcelDesc: 'Bulk import',
    importExcelTooltip:
      'Upload Excel (.xlsx). Ctrl+Click to download the Manual QA template.',
}

const CASES_VIEW_KEY = 'cases.view'
const CASES_GROUP_KEY = 'cases.groupBy'
const TABLE_PAGE_SIZE = 15
/** Board view loads a bigger slice than one table page (backend caps take at 500). */
const BOARD_TAKE = 300
const CASE_GROUP_VALUES = CASE_BOARD_GROUPS.map((g) => g.value)

function readStoredValue(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback
  } catch {
    return fallback
  }
}

export default function ScenariosPage() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const canWrite = canMutateQa(user?.role)
  const menuRef = useRef(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingScenario, setEditingScenario] = useState(null)
  const [searchTimeout, setSearchTimeout] = useState(null)
  const [showCreateMenu, setShowCreateMenu] = useState(false)

  // New feature state
  const [showTemplatePicker, setShowTemplatePicker] = useState(false)
  const [showQuickRecord, setShowQuickRecord] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [importPreviewData, setImportPreviewData] = useState(null)
  const [importIsLoading, setImportIsLoading] = useState(false)
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [panelCaseId, setPanelCaseId] = useState(null)
  const [bulkExecuteStatus, setBulkExecuteStatus] = useState(null) // null | 'running' | 'done'
  const [bulkResults, setBulkResults] = useState([]) // [{id, name, status, executionId}]

  // Cases board: Table | Board view + "Group by" (priority / caseType / folder)
  const [view, setView] = useState(() =>
    readStoredValue(CASES_VIEW_KEY, 'table') === 'board' ? 'board' : 'table'
  )
  const [groupBy, setGroupBy] = useState(() => {
    const stored = readStoredValue(CASES_GROUP_KEY, 'priority')
    return CASE_GROUP_VALUES.includes(stored) ? stored : 'priority'
  })

  const {
    scenarios,
    isLoading,
    error,
    pagination,
    fetchScenarios,
    createScenario,
    updateScenario,
    deleteScenario,
    duplicateScenario,
    setSelectedScenario,
    clearError,
    favoritesOnly,
    filterTag,
    availableTags,
    fetchTags,
    toggleFavorite,
    updateScenarioTags,
    setFavoritesOnly,
    setFilterTag,
    moveScenarios,
  } = useScenarioStore()
  const selectedFolderKey = useFolderStore((s) => s.selectedKey)
  const selectedProjectId = useFolderStore((s) => s.selectedProjectId)
  const folderTree = useFolderStore((s) => s.tree)
  const fetchFolders = useFolderStore((s) => s.fetchFolders)
  const setSelectedProjectId = useFolderStore((s) => s.setSelectedProjectId)
  const currentProject =
    selectedProjectId === 'all'
      ? null
      : folderTree.find((r) => r.id === selectedProjectId) || null
  const activeFolderId =
    selectedFolderKey === 'all' || selectedFolderKey === 'unfiled' ? null : selectedFolderKey
  const folderOptions = useMemo(() => {
    if (selectedProjectId === 'all') return flattenFolderOptions(folderTree)
    const project = folderTree.find((r) => r.id === selectedProjectId)
    if (!project) return flattenFolderOptions(folderTree)
    // Include project root + descendants for move targets within scope
    return [
      { id: project.id, label: `${project.name} (project)` },
      ...flattenFolderOptions(project.children || [], project.name),
    ]
  }, [folderTree, selectedProjectId])
  const projectFilterOptions = useMemo(
    () => folderTree.map((r) => ({ value: r.id, label: r.name })),
    [folderTree]
  )
  const t = i18n
  const isBoard = view === 'board'
  const pageSize = TABLE_PAGE_SIZE
  const takeForView = isBoard ? BOARD_TAKE : pageSize
  const casePage = Math.floor((pagination.skip || 0) / pageSize)
  const caseTotalPages = Math.max(1, Math.ceil((pagination.total || 0) / pageSize))

  const boardColumns = useMemo(
    () => (isBoard ? groupScenarios(scenarios, groupBy, folderOptions) : []),
    [isBoard, scenarios, groupBy, folderOptions]
  )
  const boardTruncated = isBoard && (pagination.total || 0) > scenarios.length

  const refreshList = useCallback(
    (search = '') => {
      fetchScenarios(0, takeForView, search, { favoritesOnly, tag: filterTag })
      fetchFolders()
    },
    [fetchScenarios, fetchFolders, takeForView, favoritesOnly, filterTag]
  )

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowCreateMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Load scenarios when folder / filters / view change (board loads a bigger slice)
  useEffect(() => {
    fetchScenarios(0, view === 'board' ? BOARD_TAKE : pageSize, '', { favoritesOnly, tag: filterTag })
    fetchTags()
    setPanelCaseId(null)
  }, [selectedFolderKey, view])

  // Persist the view toggle + group-by so returning users keep their board setup
  useEffect(() => {
    try {
      localStorage.setItem(CASES_VIEW_KEY, view)
    } catch {
      /* storage unavailable — toggle still works for this session */
    }
  }, [view])

  useEffect(() => {
    try {
      localStorage.setItem(CASES_GROUP_KEY, groupBy)
    } catch {
      /* ignore */
    }
  }, [groupBy])

  const handleSearch = (query) => {
    if (searchTimeout) clearTimeout(searchTimeout)
    const timeout = setTimeout(() => {
      if (query.trim()) {
        fetchScenarios(0, takeForView, query)
      } else {
        fetchScenarios(0, takeForView)
      }
    }, 300)
    setSearchTimeout(timeout)
  }

  const handleFavoritesChange = (value) => {
    setFavoritesOnly(value)
    fetchScenarios(0, takeForView, '', { favoritesOnly: value, tag: filterTag })
  }

  const handleTagFilterChange = (tag) => {
    setFilterTag(tag)
    fetchScenarios(0, takeForView, '', { favoritesOnly, tag })
  }

  const handleFolderDrop = async (payload) => {
    // Layout already moved via API; refresh filtered list for active folder
    await fetchScenarios(0, takeForView, '', { favoritesOnly, tag: filterTag })
    if (payload?.scenarioId && panelCaseId === payload.scenarioId && selectedFolderKey !== 'all') {
      setPanelCaseId(null)
    }
  }

  const handleMoveRequest = async (scenarioId, folderId) => {
    try {
      await moveScenarios([scenarioId], folderId)
      const label =
        folderId == null
          ? 'No folder'
          : folderOptions.find((f) => f.id === folderId)?.label || 'folder'
      toast.success(`Dipindah ke ${label}`)
      // If the open panel case left the current folder filter, close panel
      if (panelCaseId === scenarioId) {
        const key = selectedFolderKey
        if (key !== 'all') {
          const stillVisible =
            key === 'unfiled' ? folderId == null : folderId === key
          if (!stillVisible) setPanelCaseId(null)
        }
      }
    } catch (err) {
      toast.error(err.message || 'Gagal memindahkan case')
      throw err
    }
  }

  const handleReorder = async (draggedId, targetId) => {
    // Sort order applies inside a feature folder or No folder (not on "All")
    if (selectedFolderKey === 'all') return
    const dragged = scenarios.find((s) => s.id === draggedId)
    const target = scenarios.find((s) => s.id === targetId)
    if (!dragged || !target) return

    const folderId = target.folderId ?? null
    const sameFolder = (dragged.folderId ?? null) === folderId
    const siblings = scenarios.filter((s) => (s.folderId ?? null) === folderId)
    const ids = sameFolder
      ? siblings.map((s) => s.id)
      : siblings.filter((s) => s.id !== draggedId).map((s) => s.id)

    if (sameFolder) {
      const from = ids.indexOf(draggedId)
      const to = ids.indexOf(targetId)
      if (from < 0 || to < 0 || from === to) return
      ids.splice(from, 1)
      ids.splice(to, 0, draggedId)
    } else {
      const to = ids.indexOf(targetId)
      if (to >= 0) ids.splice(to, 0, draggedId)
      else ids.push(draggedId)
    }

    const sortOrders = ids.map((id, index) => ({ id, sortOrder: index }))
    const byId = Object.fromEntries(scenarios.map((s) => [s.id, s]))
    const optimistic = ids.map((id) => byId[id]).filter(Boolean)
    const rest = scenarios.filter((s) => !ids.includes(s.id))
    // Instant UI reorder; API persists sortOrder
    useScenarioStore.setState({ scenarios: [...optimistic, ...rest] })

    try {
      await moveScenarios(ids, folderId, sortOrders)
      toast.success('Urutan case disimpan')
    } catch (err) {
      await fetchScenarios(0, takeForView, '', { favoritesOnly, tag: filterTag })
      toast.error(err.message || 'Gagal mengubah urutan')
    }
  }

  // Cases board: drop = ubah priority / caseType (PUT) atau pindah folder (POST /move)
  const handleBoardMove = async (payload) => {
    const scenario = scenarios.find((s) => s.id === payload.scenarioId)
    if (!scenario) return
    if (scenario.userId && scenario.userId !== user?.id) {
      toast.error('Hanya pemilik case yang bisa mengubah case ini')
      return
    }
    const previous = scenarios
    useScenarioStore.setState({ scenarios: applyScenarioMove(previous, payload) })
    const label =
      payload.groupBy === 'folder'
        ? payload.folderId
          ? folderOptions.find((f) => f.id === payload.folderId)?.label || 'folder'
          : 'Tanpa folder'
        : payload.value
    try {
      if (payload.groupBy === 'folder') {
        await scenarioAPI.move([payload.scenarioId], payload.folderId)
        toast.success(`Dipindah ke ${label}`)
      } else {
        const what = payload.groupBy === 'caseType' ? 'Type' : 'Priority'
        await scenarioAPI.update(payload.scenarioId, undefined, undefined, undefined, {
          [payload.field]: payload.value,
        })
        toast.success(`${what} → ${label}`)
      }
      await fetchFolders()
    } catch (err) {
      useScenarioStore.setState({ scenarios: previous })
      toast.error(err.response?.data?.message || err.message || 'Gagal memindahkan case')
    }
  }

  const handleBulkMove = async (folderId) => {
    if (selectedIds.size === 0) return
    try {
      await moveScenarios([...selectedIds], folderId)
      const n = selectedIds.size
      setSelectedIds(new Set())
      const label =
        folderId == null
          ? 'No folder'
          : folderOptions.find((f) => f.id === folderId)?.label || 'folder'
      toast.success(`${n} case dipindah ke ${label}`)
    } catch (err) {
      toast.error(err.message || 'Gagal memindahkan case')
    }
  }

  const handleCreateTestRun = async () => {
    if (selectedIds.size === 0) return
    const title = window.prompt(
      'Judul Test Run (multi-case):',
      `Run ${new Date().toLocaleDateString('id-ID')} (${selectedIds.size} cases)`
    )
    if (title === null) return
    if (!title.trim()) {
      toast.error('Judul wajib diisi')
      return
    }
    try {
      const res = await testRunAPI.create({
        title: title.trim(),
        scenarioIds: [...selectedIds],
      })
      setSelectedIds(new Set())
      toast.success('Test Run dibuat')
      navigate(`/test-runs/${res.data.run.id}`)
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Gagal membuat Test Run')
    }
  }

  const handleBulkAssignOwner = async () => {
    if (selectedIds.size === 0) return
    const ownerId = window.prompt(
      'Set PIC / ownerId (user id) untuk case terpilih. Kosongkan untuk batal.'
    )
    if (ownerId === null || !ownerId.trim()) return
    try {
      await scenarioAPI.bulkAssignOwner([...selectedIds], ownerId.trim())
      setSelectedIds(new Set())
      refreshList()
      toast.success('PIC diperbarui')
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Gagal assign PIC')
    }
  }

  const handleToggleFavorite = async (scenarioId) => {
    try {
      await toggleFavorite(scenarioId)
    } catch {
      // error shown via store
    }
  }

  const handleEditTags = async (scenario) => {
    const input = window.prompt(
      'Enter tags (comma-separated, max 20):',
      (scenario.tags || []).join(', ')
    )
    if (input === null) return
    const tags = input.split(',').map((t) => t.trim()).filter(Boolean)
    try {
      await updateScenarioTags(scenario.id, tags)
      toast.success('Tags disimpan')
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan tags')
    }
  }

  const handleFilterChange = async (filter) => {
    if (filter === 'recent') {
      fetchScenarios(0, takeForView)
    } else if (filter === 'active') {
      try {
        const response = await fetch('/api/scenarios/stats', {
          headers: { 'Authorization': `Bearer ${localStorage.getItem('authToken')}` }
        })
        await response.json()
      } catch (err) {
        console.error('Failed to fetch scenario stats')
      }
    }
  }

  const handleCreateScenario = async (formData) => {
    try {
      await createScenario(formData.name, formData.description, formData.url, {
        folderId: formData.folderId ?? null,
        polarity: formData.polarity,
      })
      setShowCreateForm(false)
      refreshList()
      toast.success('Case berhasil dibuat')
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Gagal membuat case')
    }
  }

  const handleUpdateScenario = async (formData) => {
    try {
      await updateScenario(
        editingScenario.id,
        formData.name,
        formData.description,
        formData.url,
        { folderId: formData.folderId ?? null, polarity: formData.polarity }
      )
      setEditingScenario(null)
      refreshList()
      fetchFolders()
      toast.success('Case berhasil diperbarui')
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Gagal memperbarui case')
    }
  }

  const handleViewScenario = (scenario) => {
    setSelectedScenario(scenario)
    setPanelCaseId(scenario.id)
  }

  const panelScenarioIds = useMemo(() => scenarios.map((s) => s.id), [scenarios])

  const handleEditScenario = (scenario) => {
    setEditingScenario(scenario)
    setShowCreateForm(false)
  }

  const handleDeleteScenario = async (scenarioOrId) => {
    const scenarioId = typeof scenarioOrId === 'object' ? scenarioOrId.id : scenarioOrId
    if (!window.confirm('Delete this case?')) return
    try {
      await deleteScenario(scenarioId)
      setSelectedIds(prev => { const n = new Set(prev); n.delete(scenarioId); return n })
      fetchFolders()
      toast.success('Case berhasil dihapus')
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Gagal menghapus case')
    }
  }

  const handleDuplicateScenario = async (scenarioOrId) => {
    const scenarioId = typeof scenarioOrId === 'object' ? scenarioOrId.id : scenarioOrId
    try {
      await duplicateScenario(scenarioId)
      fetchFolders()
      toast.success('Case berhasil diduplikasi')
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Gagal menduplikasi case')
    }
  }

  const handleMarkSmoke = async (scenarioId, isSmoking) => {
    try {
      const token = localStorage.getItem('authToken')
      const endpoint = isSmoking 
        ? `/api/smoke/mark/${scenarioId}` 
        : `/api/smoke/mark/${scenarioId}`
      const method = isSmoking ? 'POST' : 'DELETE'
      
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Failed to mark scenario')
      }

      refreshList()
    } catch (error) {
      alert(`Error: ${error.message}`)
    }
  }

  const handleMarkStress = async (scenarioId, isStressing) => {
    try {
      const token = localStorage.getItem('authToken')
      const endpoint = isStressing 
        ? `/api/stress/mark/${scenarioId}` 
        : `/api/stress/mark/${scenarioId}`
      const method = isStressing ? 'POST' : 'DELETE'
      
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Failed to mark scenario')
      }

      refreshList()
    } catch (error) {
      alert(`Error: ${error.message}`)
    }
  }

  const handleMarkSecurity = async (scenarioId, isSecurity) => {
    try {
      const token = localStorage.getItem('authToken')
      const endpoint = isSecurity 
        ? `/api/security/mark/${scenarioId}` 
        : `/api/security/mark/${scenarioId}`
      const method = isSecurity ? 'POST' : 'DELETE'
      
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Failed to mark scenario')
      }

      refreshList()
    } catch (error) {
      alert(`Error: ${error.message}`)
    }
  }

  const handlePrevPage = () => {
    if (pagination.skip <= 0) return
    fetchScenarios(Math.max(0, pagination.skip - pageSize), pageSize)
  }

  const handleNextPage = () => {
    if (!pagination.hasMore) return
    fetchScenarios(pagination.skip + pageSize, pageSize)
  }

  // ── Template Library ────────────────────────────────────────────────────────
  const handleTemplateCreated = (scenario) => {
    setShowTemplatePicker(false)
    refreshList()
    navigate(`/scenarios/${scenario.id}`)
  }

  // ── Quick Record Studio (create + record in modal; no autoRecord hop) ───────
  const handleQuickRecordFinished = (scenario, meta = {}) => {
    setShowQuickRecord(false)
    refreshList()
    fetchTags()
    if (scenario?.id && !meta.cancelled) {
      navigate(`/scenarios/${scenario.id}`)
      return
    }
    if (scenario?.id && meta.cancelled) {
      // Scenario may exist with 0 steps — still open detail so QA can retry/edit
      navigate(`/scenarios/${scenario.id}`)
    }
  }

  // ── Excel Import ────────────────────────────────────────────────────────────
  const handleFileUpload = async (file) => {
    if (!file) return

    setImportIsLoading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)

      const response = await fetch('/api/import/preview', {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        }
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to preview Excel file')
      }

      const data = await response.json()
      setImportPreviewData(data.preview)
    } catch (error) {
      alert(`Error: ${error.message}`)
    } finally {
      setImportIsLoading(false)
    }
  }

  const handleConfirmImport = async (editedData) => {
    setImportIsLoading(true)
    try {
      const response = await fetch('/api/import/confirm', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        },
        body: JSON.stringify({
          ...editedData,
          folderId: activeFolderId || null,
        })
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to import scenarios')
      }

      const result = await response.json()
      setShowImportModal(false)
      setImportPreviewData(null)
      refreshList()
      alert(`Success! Created ${result.scenarios.length} scenario(s)`)
    } catch (error) {
      alert(`Error: ${error.message}`)
    } finally {
      setImportIsLoading(false)
    }
  }

  const handleCloseImport = () => {
    if (!importIsLoading) {
      setShowImportModal(false)
      setImportPreviewData(null)
    }
  }

  const handleDownloadTemplate = async () => {
    try {
      const response = await fetch('/api/import/template', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('authToken')}`
        }
      })

      if (!response.ok) {
        throw new Error('Failed to download template')
      }

      // Get the blob from response
      const blob = await response.blob()
      
      // Create a temporary URL and download
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'scenario-template.xlsx'
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (error) {
      alert(`Error: ${error.message}`)
    }
  }

  // ── Bulk Select ─────────────────────────────────────────────────────────────
  const handleToggleSelect = (id) => {
    setSelectedIds(prev => {
      const n = new Set(prev)
      if (n.has(id)) n.delete(id); else n.add(id)
      return n
    })
  }

  const handleSelectAll = () => {
    if (scenarios.length > 0 && scenarios.every((s) => selectedIds.has(s.id))) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(scenarios.map((s) => s.id)))
    }
  }

  const folderLabel =
    selectedFolderKey === 'all'
      ? 'All cases'
      : selectedFolderKey === 'unfiled'
        ? 'No folder'
        : folderOptions.find((f) => f.id === selectedFolderKey)?.label || 'Folder'

  const emptyState =
    selectedFolderKey === 'all'
      ? {
          title: 'Belum ada test case',
          hint: 'Buat Project di sidebar, lalu modul → fitur, kemudian New case di folder fitur.',
        }
      : selectedFolderKey === 'unfiled'
        ? {
            title: 'Tidak ada case tanpa folder',
            hint: 'Case di sini belum digabung ke fitur. Pindahkan ke folder fitur, atau New case.',
          }
        : {
            title: `Belum ada test case di “${folderLabel}”`,
            hint: 'New case akan menaruh case di folder aktif. Idealnya case di folder fitur (leaf).',
          }

  // ── Bulk Execute ─────────────────────────────────────────────────────────────
  const handleBulkExecute = async () => {
    const ids = [...selectedIds]
    const scenarioMap = Object.fromEntries(scenarios.map(s => [s.id, s.name]))
    setBulkResults(ids.map(id => ({ id, name: scenarioMap[id] || id, status: 'pending', executionId: null })))
    setBulkExecuteStatus('running')

    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]
      setBulkResults(prev => prev.map(r => r.id === id ? { ...r, status: 'running' } : r))
      try {
        const res = await executionAPI.executeScenario(id, { browser: 'chromium', headless: true })
        const execution = res.data.execution
        setBulkResults(prev => prev.map(r =>
          r.id === id ? { ...r, status: execution.status === 'FAILED' ? 'failed' : 'passed', executionId: execution.id } : r
        ))
      } catch {
        setBulkResults(prev => prev.map(r => r.id === id ? { ...r, status: 'error' } : r))
      }
    }
    setBulkExecuteStatus('done')
  }

  const clearBulkState = () => {
    setSelectedIds(new Set())
    setBulkExecuteStatus(null)
    setBulkResults([])
  }

  return (
    <Layout onFolderSelectionChange={() => refreshList()} onFolderDrop={handleFolderDrop}>
      <div className="space-y-5 min-w-0 w-full max-w-full overflow-x-hidden">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-subtle mb-1">
              Repository · {folderLabel}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-ink inline-flex items-center gap-2">
              {t.title}
            </h1>
            <PageSubtitle>{t.subtitle}</PageSubtitle>
            <div className="flex flex-wrap items-center gap-2 mt-2">
              {currentProject ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-2.5 py-1 text-[11px] font-semibold text-brand">
                  Project · {currentProject.name}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-ink-muted">
                  All projects
                </span>
              )}
              {selectedFolderKey !== 'all' && selectedFolderKey !== 'unfiled' && selectedFolderKey !== selectedProjectId ? (
                <span className="inline-flex items-center rounded-full border border-surface-border px-2.5 py-1 text-[11px] font-medium text-ink-muted truncate max-w-[16rem]">
                  {folderLabel}
                </span>
              ) : null}
            </div>
            {selectedFolderKey !== 'all' ? (
              <p className="text-xs text-ink-subtle mt-1">
                Urutan case: drag <span className="font-semibold">⋮⋮</span> ke baris atas/bawah.
                (Di “All cases” urutan ikut tanggal — buka folder fitur untuk sort manual.)
              </p>
            ) : null}
          </div>
          {!showCreateForm && !editingScenario && canWrite && (
            <div className="flex flex-wrap gap-2 self-start" ref={menuRef}>
              <input
                type="file"
                id="excel-upload"
                accept=".xlsx,.xls"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    handleFileUpload(e.target.files[0])
                    setShowImportModal(true)
                    setShowCreateMenu(false)
                  }
                }}
                className="hidden"
              />
              <div className="relative">
                <ActionTip tipId="cases.create">
                  <ExportFormatButton
                    format="primary"
                    icon={Plus}
                    onClick={() => setShowCreateMenu(!showCreateMenu)}
                    className="!text-sm !px-3 !py-2 whitespace-nowrap"
                    iconSize={16}
                    data-testid="create-scenario-btn"
                    title="New case — blank, template, import, or record"
                  >
                    {t.createScenarioBtn}
                    <ChevronDown size={14} className="ml-1 opacity-80" />
                  </ExportFormatButton>
                </ActionTip>

                {showCreateMenu && (
                  <div className="absolute top-full right-0 mt-2 w-64 bg-white dark:bg-[#1F1E22] html.theme-light:bg-white border border-[#DDDDE0] dark:border-[rgba(255,255,255,0.12)] html.theme-light:border-[#DDDDE0] rounded-xl shadow-lg z-10 overflow-hidden p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateForm(true)
                        setShowCreateMenu(false)
                      }}
                      title={t.createBlankTooltip}
                      className="w-full px-2.5 py-2 text-left rounded-lg text-[#1A1A1C] dark:text-[#E0E0E2] hover:bg-[#F5F5F7] dark:hover:bg-[#2A2A2D] html.theme-light:hover:bg-[#F5F5F7] transition-colors flex items-center gap-2.5 group"
                    >
                      <SoftIconBadge variant="html" icon={Plus} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium flex items-center gap-1">
                          {t.createBlank}
                          <Tooltip text={t.createBlankTooltip} position="right">
                            <HelpCircle size={13} className="text-[#999] opacity-0 group-hover:opacity-100 transition-opacity" />
                          </Tooltip>
                        </div>
                        <div className="text-xs text-[#666] dark:text-[#A0A0A4]">{t.createBlankDesc}</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowTemplatePicker(true)
                        setShowCreateMenu(false)
                      }}
                      title={t.templatesMenuTooltip}
                      className="w-full px-2.5 py-2 text-left rounded-lg text-[#1A1A1C] dark:text-[#E0E0E2] hover:bg-[#F5F5F7] dark:hover:bg-[#2A2A2D] html.theme-light:hover:bg-[#F5F5F7] transition-colors flex items-center gap-2.5 group mt-0.5"
                    >
                      <SoftIconBadge variant="html" icon={LayoutTemplate} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium flex items-center gap-1">
                          {t.templates}
                          <Tooltip text={t.templatesMenuTooltip} position="right">
                            <HelpCircle size={13} className="text-[#999] opacity-0 group-hover:opacity-100 transition-opacity" />
                          </Tooltip>
                        </div>
                        <div className="text-xs text-[#666] dark:text-[#A0A0A4]">{t.templatesDesc}</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        if (e.ctrlKey || e.metaKey) {
                          handleDownloadTemplate()
                        } else {
                          document.getElementById('excel-upload').click()
                        }
                        setShowCreateMenu(false)
                      }}
                      title={t.importExcelTooltip}
                      className="w-full px-2.5 py-2 text-left rounded-lg text-[#1A1A1C] dark:text-[#E0E0E2] hover:bg-[#F5F5F7] dark:hover:bg-[#2A2A2D] html.theme-light:hover:bg-[#F5F5F7] transition-colors flex items-center gap-2.5 group mt-0.5"
                    >
                      <SoftIconBadge variant="csv" icon={FileSpreadsheet} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium flex items-center gap-1">
                          {t.importExcel}
                          <Tooltip text={t.importExcelTooltip} position="right">
                            <HelpCircle size={13} className="text-[#999] opacity-0 group-hover:opacity-100 transition-opacity" />
                          </Tooltip>
                        </div>
                        <div className="text-xs text-[#666] dark:text-[#A0A0A4]">{t.importExcelDesc}</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowQuickRecord(true)
                        setShowCreateMenu(false)
                      }}
                      title={t.quickRecordTooltip}
                      className="w-full px-2.5 py-2 text-left rounded-lg text-[#1A1A1C] dark:text-[#E0E0E2] hover:bg-[#F5F5F7] dark:hover:bg-[#2A2A2D] html.theme-light:hover:bg-[#F5F5F7] transition-colors flex items-center gap-2.5 group mt-0.5"
                    >
                      <SoftIconBadge variant="csv" icon={Zap} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium flex items-center gap-1">
                          {t.quickRecord}
                          <Tooltip text={t.quickRecordTooltip} position="right">
                            <HelpCircle size={13} className="text-[#999] opacity-0 group-hover:opacity-100 transition-opacity" />
                          </Tooltip>
                        </div>
                        <div className="text-xs text-[#666] dark:text-[#A0A0A4]">{t.quickRecordDesc}</div>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <Alert type="error" message={error} onClose={clearError} />
        )}

        {/* Create/Edit Form */}
        {(showCreateForm || editingScenario) && (
          <Card>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <h2 className="text-xl font-bold text-[#E0E0E2]">
                {editingScenario ? 'Edit Case' : 'New blank case'}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setShowCreateForm(false); setEditingScenario(null) }}
                  className="text-[#666] hover:text-[#E0E0E2] text-2xl leading-none px-1"
                  type="button"
                >✕</button>
              </div>
            </div>
            {editingScenario ? (
              <p className="text-sm text-[#8A8A8F] mb-4 -mt-2">
                Ubah <strong className="text-[#E0E0E2]">nama</strong>, deskripsi, dan URL. Steps diedit di panel kanan.
              </p>
            ) : (
              <p className="text-sm text-[#8A8A8F] mb-4 -mt-2">
                Isi nama case dan pilih folder. URL boleh dikosongkan — tambah steps di panel setelah case dibuat.
              </p>
            )}

            <ScenarioForm
              onSubmit={editingScenario ? handleUpdateScenario : handleCreateScenario}
              initialScenario={editingScenario}
              isLoading={isLoading}
              folderOptions={folderOptions}
              defaultFolderId={activeFolderId}
            />
          </Card>
        )}

        {/* Bulk Execute Panel */}
        {!showCreateForm && !editingScenario && canWrite && selectedIds.size > 0 && (
          <div className="bg-[#0F766E]/10 border border-[#0F766E]/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <p className="text-sm font-semibold text-[#E0E0E2]">
                {t.selectedCount(selectedIds.size)}
              </p>
              {bulkExecuteStatus === 'running' && (
                <p className="text-xs text-[#8A8A8F] mt-1">{t.runningBulk}</p>
              )}
            </div>

            {/* Bulk Results */}
            {bulkResults.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {bulkResults.map(r => (
                  <div key={r.id} className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-[#0F0E11] border border-[rgba(255,255,255,0.07)]">
                    {r.status === 'pending' && <span className="text-[#555]">⏳</span>}
                    {r.status === 'running' && <Spinner size="sm" />}
                    {r.status === 'passed' && <span className="text-green-400">✓</span>}
                    {r.status === 'failed' && <span className="text-red-400">✗</span>}
                    {r.status === 'error' && <span className="text-yellow-400">!</span>}
                    <span className={
                      r.status === 'passed' ? 'text-green-400' :
                      r.status === 'failed' ? 'text-red-400' :
                      r.status === 'running' ? 'text-[#0F766E]' :
                      'text-[#8A8A8F]'
                    }>{r.name.length > 20 ? r.name.slice(0, 20) + '…' : r.name}</span>
                    {r.executionId && (
                      <button
                        onClick={() => navigate(`/scenarios/${r.id}`)}
                        className="text-[#0F766E] hover:underline ml-1"
                      >↗</button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row flex-wrap gap-2 w-full sm:w-auto sm:justify-end">
              {bulkExecuteStatus !== 'running' && (
                <>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleCreateTestRun}
                    disabled={bulkExecuteStatus === 'running'}
                    className="w-full sm:w-auto"
                  >
                    Create Test Run ({selectedIds.size})
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleBulkExecute}
                    disabled={bulkExecuteStatus === 'running'}
                    className="w-full sm:w-auto"
                  >
                    ▶ Run automated
                  </Button>
                  <FolderMovePicker
                    folderOptions={folderOptions}
                    currentFolderId={activeFolderId || null}
                    onSelect={handleBulkMove}
                    variant="button"
                    className="w-full sm:w-auto [&_button]:w-full sm:[&_button]:w-auto"
                    align="right"
                    stopRowClick={false}
                  />
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleBulkAssignOwner}
                    className="w-full sm:w-auto"
                  >
                    Set PIC…
                  </Button>
                </>
              )}
              <Button variant="ghost" size="sm" onClick={clearBulkState} className="w-full sm:w-auto">
                {bulkExecuteStatus === 'done' ? t.close : t.cancel}
              </Button>
            </div>
          </div>
        )}

        {/* Search and Filters */}
        {!showCreateForm && !editingScenario && (
          <Card>
            <ScenarioSearch
              onSearch={handleSearch}
              onFilterChange={handleFilterChange}
              isLoading={isLoading}
              availableTags={availableTags}
              favoritesOnly={favoritesOnly}
              filterTag={filterTag}
              onFavoritesChange={handleFavoritesChange}
              onTagChange={handleTagFilterChange}
              projectOptions={projectFilterOptions}
              projectId={selectedProjectId}
              onProjectChange={(id) => setSelectedProjectId(id)}
            />
          </Card>
        )}

        {/* View toggle (Table | Board) + Group by */}
        {!showCreateForm && !editingScenario && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex rounded-lg border border-surface-border bg-surface p-0.5"
              role="group"
              aria-label="Tampilan case"
            >
              <button
                type="button"
                onClick={() => setView('table')}
                aria-pressed={!isBoard}
                className={`inline-flex items-center gap-1.5 min-h-9 px-3 rounded-md text-xs font-semibold transition-colors ${
                  !isBoard ? 'bg-brand text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <Table2 size={14} /> Table
              </button>
              <button
                type="button"
                onClick={() => setView('board')}
                aria-pressed={isBoard}
                className={`inline-flex items-center gap-1.5 min-h-9 px-3 rounded-md text-xs font-semibold transition-colors ${
                  isBoard ? 'bg-brand text-white shadow-sm' : 'text-ink-muted hover:text-ink'
                }`}
              >
                <SquareKanban size={14} /> Board
              </button>
            </div>
            {isBoard ? (
              <div className="flex items-center gap-2">
                <label htmlFor="case-group-by" className="text-xs font-medium text-ink-muted">
                  Group by
                </label>
                <select
                  id="case-group-by"
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value)}
                  className="min-h-10 rounded-lg border border-surface-border bg-surface px-2.5 py-2 text-xs text-ink"
                >
                  {CASE_BOARD_GROUPS.map((g) => (
                    <option key={g.value} value={g.value}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>
        )}

        {/* Repository list / board + Testiny-style right detail panel */}
        {!showCreateForm && !editingScenario && (
          <div
            className={
              panelCaseId
                ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)] xl:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] gap-4 min-w-0 w-full items-start'
                : 'min-w-0 w-full'
            }
          >
            <div className="min-w-0 w-full max-w-full overflow-hidden space-y-3 relative z-0">
              {isBoard ? (
                <>
                  <ScenarioBoard
                    columns={boardColumns}
                    groupBy={groupBy}
                    dragEnabled={canWrite}
                    canDrag={(s) => canWrite && (!s.userId || s.userId === user?.id)}
                    folderLabelFor={(s) => caseFolderLabel(s, folderOptions)}
                    onMove={handleBoardMove}
                    onOpenScenario={(s) => setPanelCaseId(s.id)}
                    onToggleFavorite={canWrite ? (s) => handleToggleFavorite(s.id) : undefined}
                  />
                  {isLoading ? (
                    <p className="text-xs text-ink-subtle text-center">Memuat…</p>
                  ) : null}
                  {boardTruncated ? (
                    <p className="text-xs text-ink-muted">
                      Menampilkan {scenarios.length} dari {pagination.total} case — perjelas filter
                      atau pilih folder untuk mempersempit board.
                    </p>
                  ) : null}
                </>
              ) : (
              <>
              <ScenarioRepositoryTable
                scenarios={scenarios}
                selectedIds={selectedIds}
                activeId={panelCaseId}
                compact={Boolean(panelCaseId)}
                readOnly={!canWrite}
                onToggleSelect={canWrite ? handleToggleSelect : undefined}
                onToggleSelectAll={canWrite ? handleSelectAll : undefined}
                onOpen={handleViewScenario}
                onEdit={canWrite ? handleEditScenario : undefined}
                onDuplicate={canWrite ? handleDuplicateScenario : undefined}
                onDelete={
                  canWrite
                    ? (s) => {
                        if (panelCaseId && (s?.id === panelCaseId || s === panelCaseId)) {
                          setPanelCaseId(null)
                        }
                        handleDeleteScenario(s)
                      }
                    : undefined
                }
                onToggleFavorite={canWrite ? handleToggleFavorite : undefined}
                onMoveRequest={canWrite ? handleMoveRequest : undefined}
                onReorder={
                  canWrite && selectedFolderKey !== 'all' ? handleReorder : undefined
                }
                reorderEnabled={canWrite && selectedFolderKey !== 'all'}
                folderOptions={folderOptions}
                isLoading={isLoading}
                emptyTitle={emptyState.title}
                emptyHint={emptyState.hint}
                onCreateEmpty={canWrite ? () => setShowCreateForm(true) : undefined}
                createEmptyLabel={t.createManual}
              />
              {pagination.total > pageSize && (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
                  <p className="text-xs text-ink-muted tabular-nums inline-flex items-center gap-1.5">
                    Showing {pagination.skip + 1}-
                    {Math.min(pagination.skip + pageSize, pagination.total)} of {pagination.total}
                    {' · '}page {casePage + 1}/{caseTotalPages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handlePrevPage}
                      disabled={isLoading || pagination.skip <= 0}
                    >
                      ← Prev
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleNextPage}
                      disabled={isLoading || !pagination.hasMore}
                    >
                      Next →
                    </Button>
                  </div>
                </div>
              )}
              </>
              )}
            </div>

            {panelCaseId ? (
              <>
                {/* Mobile / tablet: overlay drawer */}
                <button
                  type="button"
                  className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
                  aria-label="Close detail panel"
                  onClick={() => setPanelCaseId(null)}
                />
                <div className="fixed inset-y-0 right-0 z-40 w-[min(100%,24rem)] sm:w-[28rem] lg:static lg:z-10 lg:w-auto lg:max-w-none min-w-0 h-[100dvh] max-h-[100dvh] lg:h-[calc(100vh-5.5rem)] lg:max-h-[calc(100vh-5.5rem)] lg:sticky lg:top-3 flex flex-col min-h-0 isolate">
                  <CaseDetailSidePanel
                    scenarioId={panelCaseId}
                    scenarioIds={panelScenarioIds}
                    folderOptions={folderOptions}
                    readOnly={!canWrite}
                    onMoveRequest={canWrite ? handleMoveRequest : undefined}
                    onClose={() => setPanelCaseId(null)}
                    onSelectId={setPanelCaseId}
                    onSaved={(updated) => {
                      if (updated?.priority != null || updated?.name) {
                        refreshList()
                      }
                    }}
                  />
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>

      {/* Modals */}
      {showTemplatePicker && (
        <TemplatePickerModal
          onClose={() => setShowTemplatePicker(false)}
          onCreated={handleTemplateCreated}
          folderId={activeFolderId}
        />
      )}
      {showQuickRecord && (
        <QuickRecordModal
          onClose={() => setShowQuickRecord(false)}
          onFinished={handleQuickRecordFinished}
          folderId={activeFolderId}
        />
      )}
      {showImportModal && importPreviewData && (
        <ImportPreviewModal
          data={importPreviewData}
          isLoading={importIsLoading}
          onConfirm={handleConfirmImport}
          onCancel={handleCloseImport}
        />
      )}
    </Layout>
  )
}
