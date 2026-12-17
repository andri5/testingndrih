import ExcelJS from 'exceljs'
import { prisma } from '../lib/prisma.js'
import { allocateScenarioCode } from '../utils/scenarioCode.js'
import { sanitizeRichText } from '../utils/richText.js'

const VALID_TYPES = [
  'NAVIGATE', 'CLICK', 'FILL', 'SCREENSHOT', 'WAIT', 'ASSERTION',
  'API_CALL', 'HOVER', 'SCROLL', 'FILE_UPLOAD', 'DRAG', 'MOCK_ROUTE',
]

const VALID_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']
// Aligned with the app's case Type select (ScenarioDetailPage)
const VALID_CASE_TYPES = ['Functional', 'Regression', 'Smoke', 'Other']
const VALID_POLARITIES = ['POSITIVE', 'NEGATIVE']
// Matches scenarioFolderService.MAX_FOLDER_DEPTH (Project → Modul → Fitur)
const MAX_FOLDER_DEPTH = 5

/** Accept current + legacy header names (case-insensitive, trimmed) */
const HEADER_ALIASES = {
  featureFolder: ['Folder Path', 'Feature Folder', 'Folder', 'Fitur', 'Path'],
  caseName: ['Case Name', 'Scenario Name', 'Name'],
  description: ['Description', 'Deskripsi'],
  baseUrl: ['Base URL', 'URL'],
  precondition: ['Precondition', 'Prasyarat'],
  caseExpectedResult: ['Case Expected Result', 'Expected Result', 'Expected Result (Case)'],
  priority: ['Priority', 'Severity', 'Prioritas'],
  caseType: ['Case Type', 'Type (Case)'],
  polarity: ['Polarity', 'Jenis Skenario', 'Tipe Skenario', 'Scenario Type'],
  tags: ['Tags', 'Tag', 'Label'],
  stepNum: ['Step #', 'Step Number', 'Step'],
  stepType: ['Step Type', 'Type'],
  stepDescription: ['Step Description', 'Description (Step)'],
  stepExpectedResult: ['Step Expected Result', 'Expected Result (Step)'],
  selector: ['Selector'],
  value: ['Value'],
  metadata: ['Metadata (JSON)', 'Metadata'],
}

/** ExcelJS cell value → plain trimmed text (handles rich text / formula cells) */
function cellToText(val) {
  if (val === null || val === undefined || val === '') return ''
  if (typeof val === 'object') {
    if (Array.isArray(val.richText)) {
      return val.richText.map((t) => t.text || '').join('').trim()
    }
    if (val.text) return String(val.text).trim()
    if (val.result != null) return String(val.result).trim()
    return ''
  }
  return String(val).trim()
}

function lookupHeader(headerMap, name) {
  if (!name) return null
  if (headerMap[name] != null) return headerMap[name]
  return headerMap[name.toLowerCase()] ?? null
}

function resolveHeaders(headerMap) {
  const resolved = {}
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    for (const alias of aliases) {
      const col = lookupHeader(headerMap, alias)
      if (col != null) {
        resolved[key] = col
        break
      }
    }
  }
  return resolved
}

function normalizePriority(value) {
  const p = String(value || 'MEDIUM').trim().toUpperCase()
  return VALID_PRIORITIES.includes(p) ? p : 'MEDIUM'
}

function normalizeCaseType(value) {
  const raw = String(value || 'Functional').trim()
  if (!raw) return 'Functional'
  const hit = VALID_CASE_TYPES.find((t) => t.toLowerCase() === raw.toLowerCase())
  if (hit) return hit
  // Legacy value: "Sanity" is not an option in the app anymore → Other
  if (raw.toLowerCase() === 'sanity') return 'Other'
  return raw
}

function normalizePolarity(value) {
  const raw = String(value || '').trim().toUpperCase()
  if (['NEGATIVE', 'NEGATIF', 'NEG'].includes(raw)) return 'NEGATIVE'
  return 'POSITIVE'
}

/** Comma-separated tags or array → lowercase unique array (max 20), same as scenarioService */
function normalizeTags(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(',')
  const cleaned = list
    .map((t) => String(t).trim().toLowerCase())
    .filter(Boolean)
  return [...new Set(cleaned)].slice(0, 20)
}

/** Step metadata is stored as JSON string (same as testStepService) */
function normalizeMetadata(value) {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'object') return JSON.stringify(value)
  const str = String(value).trim()
  if (!str) return null
  try {
    return JSON.stringify(JSON.parse(str))
  } catch {
    return null
  }
}

function normalizeUrl(url) {
  const trimmed = String(url || '').trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed
  return `https://${trimmed}`
}

/**
 * Folder Path → array of folder names.
 * Supports "Project / Modul / Fitur", "Project > Modul > Fitur", "Project\Modul\Fitur".
 */
function splitFolderPath(folderPath) {
  return String(folderPath || '')
    .split(/\s*(?:\/|>|\\|→)\s*/)
    .map((part) => part.trim())
    .filter(Boolean)
}

function colLetter(colIndex1Based) {
  let n = colIndex1Based
  let s = ''
  while (n > 0) {
    const m = (n - 1) % 26
    s = String.fromCharCode(65 + m) + s
    n = Math.floor((n - 1) / 26)
  }
  return s
}

/**
 * Parse Excel for bulk case import (Manual QA + steps).
 *
 * Current format columns:
 * Folder Path | Case Name | Description | Base URL | Precondition |
 * Case Expected Result | Priority | Case Type | Polarity | Tags |
 * Step # | Step Type | Step Description | Step Expected Result | Selector | Value | Metadata (JSON)
 *
 * - Base URL is optional (same as the app's create-case form).
 * - Folder Path supports hierarchy "Project / Modul / Fitur".
 * - Legacy columns (Feature Folder / Scenario Name / Type / Severity) still accepted.
 */
export async function parseExcelFile(buffer) {
  try {
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(buffer)

    const worksheet = workbook.worksheets[0]
    if (!worksheet) {
      throw new Error('Excel file has no worksheets')
    }

    const headerRow = worksheet.getRow(1)
    const headerMap = {}
    headerRow.eachCell((cell, colNumber) => {
      const text = cellToText(cell.value)
      if (text) {
        headerMap[text] = colNumber
        headerMap[text.toLowerCase()] = colNumber
      }
    })

    const headers = resolveHeaders(headerMap)

    if (!headers.caseName) {
      throw new Error('Required column not found: "Case Name" (or legacy "Scenario Name")')
    }
    if (!headers.stepNum || !headers.stepType || !headers.stepDescription) {
      throw new Error('Required columns: "Step #", "Step Type" (or "Type"), "Step Description"')
    }

    // Avoid using case-level "Type" as step type when both exist under alias "Type"
    if (headers.caseType && headers.stepType && headers.caseType === headers.stepType) {
      // Prefer explicit "Step Type" if present in raw headers
      const stepTypeCol = lookupHeader(headerMap, 'Step Type')
      const caseTypeCol = lookupHeader(headerMap, 'Case Type')
      if (stepTypeCol) headers.stepType = stepTypeCol
      if (caseTypeCol) headers.caseType = caseTypeCol
    }

    const scenarios = []
    let currentScenario = null

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return

      const get = (key) => {
        const col = headers[key]
        if (!col) return null
        const text = cellToText(row.getCell(col).value)
        return text || null
      }

      const caseName = get('caseName')
      const stepNum = get('stepNum')

      if (!caseName && !stepNum) return

      if (caseName) {
        const folderPath = get('featureFolder')
        if (folderPath) {
          const parts = splitFolderPath(folderPath)
          if (parts.length > MAX_FOLDER_DEPTH) {
            throw new Error(
              `Row ${rowNumber}: Folder Path terlalu dalam (${parts.length} level). Maksimal ${MAX_FOLDER_DEPTH} level.`
            )
          }
        }

        const url = get('baseUrl')

        currentScenario = {
          name: caseName,
          description: get('description') || '',
          // URL optional — same as app create-case form
          url: normalizeUrl(url),
          featureFolder: folderPath || null,
          precondition: get('precondition') || null,
          expectedResult: get('caseExpectedResult') || null,
          priority: normalizePriority(get('priority')),
          caseType: normalizeCaseType(get('caseType')),
          polarity: normalizePolarity(get('polarity')),
          tags: normalizeTags(get('tags')),
          steps: [],
        }
        scenarios.push(currentScenario)
      }

      if (!currentScenario) {
        throw new Error(`Row ${rowNumber}: Step found before a Case Name / Scenario Name`)
      }

      if (!stepNum) return

      const rawType = get('stepType')
      const type = rawType ? rawType.toUpperCase() : null
      if (!type || !VALID_TYPES.includes(type)) {
        throw new Error(
          `Row ${rowNumber}: Step Type "${rawType}" is invalid. Choose from: ${VALID_TYPES.join(', ')}`
        )
      }

      const stepDesc = get('stepDescription')
      if (!stepDesc) throw new Error(`Row ${rowNumber}: "Step Description" is required`)

      const stepNumber = parseInt(stepNum, 10)
      if (Number.isNaN(stepNumber)) {
        throw new Error(`Row ${rowNumber}: "Step #" must be a number`)
      }
      if (currentScenario.steps.some((s) => s.stepNumber === stepNumber)) {
        throw new Error(`Row ${rowNumber}: Duplicate Step # ${stepNumber} in "${currentScenario.name}"`)
      }

      const metadataRaw = get('metadata')
      let metadata = null
      if (metadataRaw) {
        try {
          metadata = JSON.stringify(JSON.parse(metadataRaw))
        } catch {
          throw new Error(`Row ${rowNumber}: "Metadata" must be valid JSON`)
        }
      }

      currentScenario.steps.push({
        stepNumber,
        type,
        description: stepDesc,
        expectedResult: get('stepExpectedResult') || null,
        selector: get('selector'),
        value: get('value'),
        metadata,
      })
    })

    if (scenarios.length === 0) throw new Error('No cases found in the Excel file')

    scenarios.forEach((s) => s.steps.sort((a, b) => a.stepNumber - b.stepNumber))

    const totalSteps = scenarios.reduce((sum, s) => sum + s.steps.length, 0)

    return {
      success: true,
      scenarios,
      totalScenarios: scenarios.length,
      totalSteps,
    }
  } catch (error) {
    throw new Error(`Excel parsing error: ${error.message}`)
  }
}

/**
 * Resolve a Folder Path ("Project / Modul / Fitur") to a folder id.
 * Each level is found or created under its parent (same tree as the app's sidebar).
 * A plain name (no separator) behaves like before: a root-level folder.
 */
async function resolveFolderId(tx, userId, folderName, fallbackFolderId) {
  const parts = splitFolderPath(folderName)
  if (!parts.length) return fallbackFolderId || null

  let parentId = null
  let folder = null

  for (const part of parts) {
    const existing = await tx.scenarioFolder.findFirst({
      where: { userId, name: part, parentId },
    })
    if (existing) {
      folder = existing
    } else {
      const siblings = await tx.scenarioFolder.count({
        where: { userId, parentId },
      })
      folder = await tx.scenarioFolder.create({
        data: {
          name: part,
          userId,
          parentId,
          sortOrder: siblings,
        },
      })
    }
    parentId = folder.id
  }

  return folder.id
}

/**
 * Create scenarios and test steps from parsed data
 */
export async function createScenariosFromParsedData(userId, parsedData, options = {}) {
  try {
    const fallbackFolderId = options.folderId || null
    const results = await prisma.$transaction(async (tx) => {
      const createdScenarios = []
      const folderCache = new Map()

      for (const scenarioData of parsedData.scenarios) {
        const folderPathKey = splitFolderPath(scenarioData.featureFolder)
          .map((p) => p.toLowerCase())
          .join('/')
        const folderKey = folderPathKey
          ? folderPathKey
          : `__fallback__:${fallbackFolderId || 'none'}`

        let folderId
        if (folderCache.has(folderKey)) {
          folderId = folderCache.get(folderKey)
        } else {
          folderId = await resolveFolderId(
            tx,
            userId,
            scenarioData.featureFolder,
            fallbackFolderId
          )
          folderCache.set(folderKey, folderId)
        }

        const siblingCount = await tx.scenario.count({
          where: { userId, folderId: folderId || null },
        })
        const scenarioCode = await allocateScenarioCode(tx, {
          folderId: folderId || null,
          userId,
        })

        const scenario = await tx.scenario.create({
          data: {
            name: scenarioData.name,
            description: sanitizeRichText(scenarioData.description || '') || '',
            url: normalizeUrl(scenarioData.url),
            userId,
            ownerId: userId,
            steps: 0,
            folderId: folderId || null,
            sortOrder: siblingCount,
            scenarioCode,
            precondition:
              scenarioData.precondition != null
                ? sanitizeRichText(String(scenarioData.precondition))
                : null,
            expectedResult:
              scenarioData.expectedResult != null
                ? sanitizeRichText(String(scenarioData.expectedResult))
                : null,
            priority: normalizePriority(scenarioData.priority),
            caseType: normalizeCaseType(scenarioData.caseType),
            polarity: normalizePolarity(scenarioData.polarity),
            tags: normalizeTags(scenarioData.tags),
          },
        })

        const createdSteps = []
        for (const stepData of scenarioData.steps) {
          const step = await tx.testStep.create({
            data: {
              scenarioId: scenario.id,
              stepNumber: stepData.stepNumber,
              type: stepData.type,
              description: sanitizeRichText(String(stepData.description)),
              expectedResult:
                stepData.expectedResult != null
                  ? sanitizeRichText(String(stepData.expectedResult))
                  : null,
              selector: stepData.selector,
              value: stepData.value,
              metadata: normalizeMetadata(stepData.metadata),
            },
          })
          createdSteps.push(step)
        }

        await tx.scenario.update({
          where: { id: scenario.id },
          data: { steps: createdSteps.length },
        })

        createdScenarios.push({
          id: scenario.id,
          name: scenario.name,
          featureFolder: scenarioData.featureFolder || null,
          stepCount: createdSteps.length,
          scenarioCode,
        })
      }

      return createdScenarios
    })

    return {
      success: true,
      message: `Berhasil membuat ${results.length} case`,
      scenarios: results,
    }
  } catch (error) {
    throw new Error(`Failed to create scenario: ${error.message}`)
  }
}

/**
 * Generate template Excel aligned with the current app:
 * nested folders (Project / Modul / Fitur), case meta (Priority, Case Type,
 * Polarity, Tags), optional Base URL, and steps incl. Metadata (JSON).
 */
export async function generateTemplateExcel() {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Test Sambil Ngopi'
  workbook.created = new Date()

  const ws = workbook.addWorksheet('Template')

  const columns = [
    { header: 'Folder Path', key: 'featureFolder', width: 24 },
    { header: 'Case Name', key: 'caseName', width: 26 },
    { header: 'Description', key: 'description', width: 28 },
    { header: 'Base URL', key: 'baseUrl', width: 34 },
    { header: 'Precondition', key: 'precondition', width: 28 },
    { header: 'Case Expected Result', key: 'caseExpectedResult', width: 30 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Case Type', key: 'caseType', width: 14 },
    { header: 'Polarity', key: 'polarity', width: 14 },
    { header: 'Tags', key: 'tags', width: 20 },
    { header: 'Step #', key: 'stepNum', width: 9 },
    { header: 'Step Type', key: 'stepType', width: 14 },
    { header: 'Step Description', key: 'stepDesc', width: 32 },
    { header: 'Step Expected Result', key: 'stepExpectedResult', width: 28 },
    { header: 'Selector', key: 'selector', width: 26 },
    { header: 'Value', key: 'value', width: 28 },
    { header: 'Metadata (JSON)', key: 'metadata', width: 28 },
  ]
  ws.columns = columns

  const headerRow = ws.getRow(1)
  headerRow.height = 24
  headerRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } }
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
    cell.border = { bottom: { style: 'medium', color: { argb: 'FF14B8A6' } } }
  })

  const TEAL = 'FFCCFBF1'
  const AMBER = 'FFFEF3C7'

  const sampleData = [
    {
      featureFolder: 'eRispro / Auth / Login',
      caseName: 'Login valid',
      description: 'User login dengan kredensial benar',
      baseUrl: 'https://app.example.com',
      precondition: 'User sudah terdaftar dan aktif',
      caseExpectedResult: 'Masuk dashboard dan melihat menu utama',
      priority: 'HIGH',
      caseType: 'Functional',
      polarity: 'POSITIVE',
      tags: 'login, auth, smoke',
      stepNum: 1,
      stepType: 'NAVIGATE',
      stepDesc: 'Buka halaman login',
      stepExpectedResult: 'Form login tampil',
      selector: '',
      value: 'https://app.example.com/login',
      metadata: '',
      _color: TEAL,
    },
    {
      featureFolder: '',
      caseName: '',
      description: '',
      baseUrl: '',
      precondition: '',
      caseExpectedResult: '',
      priority: '',
      caseType: '',
      stepNum: 2,
      stepType: 'FILL',
      stepDesc: 'Isi email',
      stepExpectedResult: 'Email terisi',
      selector: '#email',
      value: 'user@test.com',
      _color: TEAL,
    },
    {
      featureFolder: '',
      caseName: '',
      description: '',
      baseUrl: '',
      precondition: '',
      caseExpectedResult: '',
      priority: '',
      caseType: '',
      stepNum: 3,
      stepType: 'FILL',
      stepDesc: 'Isi password',
      stepExpectedResult: 'Password terisi',
      selector: '#password',
      value: 'secret123',
      _color: TEAL,
    },
    {
      featureFolder: '',
      caseName: '',
      description: '',
      baseUrl: '',
      precondition: '',
      caseExpectedResult: '',
      priority: '',
      caseType: '',
      stepNum: 4,
      stepType: 'CLICK',
      stepDesc: 'Klik tombol login',
      stepExpectedResult: 'Redirect ke dashboard',
      selector: 'button[type=submit]',
      value: '',
      metadata: '{"maxRetries":2}',
      _color: TEAL,
    },
    {
      featureFolder: '',
      caseName: '',
      description: '',
      baseUrl: '',
      precondition: '',
      caseExpectedResult: '',
      priority: '',
      caseType: '',
      stepNum: 5,
      stepType: 'ASSERTION',
      stepDesc: 'Verifikasi dashboard',
      stepExpectedResult: 'Teks Welcome terlihat',
      selector: '.dashboard',
      value: 'Welcome',
      _color: TEAL,
    },
    {
      featureFolder: 'eRispro / Auth / Login',
      caseName: 'Login invalid',
      description: 'Password salah ditolak',
      baseUrl: 'https://app.example.com',
      precondition: 'User sudah terdaftar',
      caseExpectedResult: 'Pesan error password salah',
      priority: 'MEDIUM',
      caseType: 'Functional',
      polarity: 'NEGATIVE',
      tags: 'login, auth, negative',
      stepNum: 1,
      stepType: 'NAVIGATE',
      stepDesc: 'Buka halaman login',
      stepExpectedResult: 'Form login tampil',
      selector: '',
      value: 'https://app.example.com/login',
      metadata: '',
      _color: AMBER,
    },
    {
      featureFolder: '',
      caseName: '',
      description: '',
      baseUrl: '',
      precondition: '',
      caseExpectedResult: '',
      priority: '',
      caseType: '',
      stepNum: 2,
      stepType: 'FILL',
      stepDesc: 'Isi email',
      stepExpectedResult: '',
      selector: '#email',
      value: 'user@test.com',
      _color: AMBER,
    },
    {
      featureFolder: '',
      caseName: '',
      description: '',
      baseUrl: '',
      precondition: '',
      caseExpectedResult: '',
      priority: '',
      caseType: '',
      stepNum: 3,
      stepType: 'FILL',
      stepDesc: 'Isi password salah',
      stepExpectedResult: '',
      selector: '#password',
      value: 'wrong-pass',
      _color: AMBER,
    },
    {
      featureFolder: '',
      caseName: '',
      description: '',
      baseUrl: '',
      precondition: '',
      caseExpectedResult: '',
      priority: '',
      caseType: '',
      stepNum: 4,
      stepType: 'CLICK',
      stepDesc: 'Klik login',
      stepExpectedResult: 'Error message tampil',
      selector: 'button[type=submit]',
      value: '',
      _color: AMBER,
    },
  ]

  sampleData.forEach((data) => {
    const { _color, ...rowData } = data
    const row = ws.addRow(rowData)
    row.height = 18
    row.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: _color } }
      cell.alignment = { vertical: 'middle', wrapText: false }
      cell.border = {
        top: { style: 'hair', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'hair', color: { argb: 'FFCBD5E1' } },
      }
    })
    if (rowData.caseName) {
      row.getCell(2).font = { bold: true }
    }
  })

  const priorityCol = colLetter(columns.findIndex((c) => c.key === 'priority') + 1)
  const caseTypeCol = colLetter(columns.findIndex((c) => c.key === 'caseType') + 1)
  const polarityCol = colLetter(columns.findIndex((c) => c.key === 'polarity') + 1)
  const stepTypeCol = colLetter(columns.findIndex((c) => c.key === 'stepType') + 1)

  ws.dataValidations.add(`${priorityCol}2:${priorityCol}500`, {
    type: 'list',
    allowBlank: true,
    showErrorMessage: true,
    errorStyle: 'stop',
    errorTitle: 'Priority tidak valid',
    error: VALID_PRIORITIES.join(', '),
    formulae: [`"${VALID_PRIORITIES.join(',')}"`],
  })

  ws.dataValidations.add(`${caseTypeCol}2:${caseTypeCol}500`, {
    type: 'list',
    allowBlank: true,
    showErrorMessage: true,
    errorStyle: 'warning',
    errorTitle: 'Case Type',
    error: VALID_CASE_TYPES.join(', '),
    formulae: [`"${VALID_CASE_TYPES.join(',')}"`],
  })

  ws.dataValidations.add(`${polarityCol}2:${polarityCol}500`, {
    type: 'list',
    allowBlank: true,
    showErrorMessage: true,
    errorStyle: 'warning',
    errorTitle: 'Polarity',
    error: VALID_POLARITIES.join(', '),
    formulae: [`"${VALID_POLARITIES.join(',')}"`],
  })

  ws.dataValidations.add(`${stepTypeCol}2:${stepTypeCol}500`, {
    type: 'list',
    allowBlank: true,
    showDropDown: false,
    showErrorMessage: true,
    errorStyle: 'stop',
    errorTitle: 'Step Type Tidak Valid',
    error: `Choose one: ${VALID_TYPES.join(', ')}`,
    formulae: [`"${VALID_TYPES.join(',')}"`],
  })

  ws.views = [{ state: 'frozen', ySplit: 1, xSplit: 2 }]

  const guideWs = workbook.addWorksheet('Petunjuk')
  guideWs.getColumn(1).width = 96

  const guideLines = [
    ['PETUNJUK IMPORT EXCEL — Test Sambil Ngopi (Manual QA)'],
    [''],
    ['STRUKTUR SAAT INI:'],
    ['  • Folder Path = Project / Modul / Fitur (contoh: eRispro / Auth / Login)'],
    ['  • 1 Case Name = 1 flow (contoh: Login valid / Login invalid)'],
    ['  • Case meta: Priority, Case Type, Polarity (Jenis Skenario), Tags'],
    ['  • Case detail: Precondition, Case Expected Result'],
    ['  • Steps: Step Type + Step Description + Step Expected Result + Selector / Value / Metadata'],
    [''],
    ['CARA MENGISI:'],
    ['  • Folder Path        → Path folder dipisah "/" atau ">" (Project / Modul / Fitur).'],
    ['                         Diisi di baris PERTAMA tiap case. Tiap level dibuat otomatis'],
    ['                         jika belum ada (maks 5 level, sama seperti sidebar).'],
    ['                         Jika kosong, case masuk folder aktif di UI (atau No folder).'],
    ['  • Case Name          → Nama case (wajib di baris pertama case).'],
    ['  • Description        → Ringkasan case (opsional; mendukung <b>/<i>/<u>).'],
    ['  • Base URL           → URL target (opsional; kosongkan jika belum ada).'],
    ['                         Tanpa http/https otomatis diberi https://.'],
    ['  • Precondition       → Kondisi awal sebelum steps (opsional).'],
    ['  • Case Expected Result → Hasil akhir yang diharapkan untuk case (opsional).'],
    ['  • Priority           → LOW / MEDIUM / HIGH / CRITICAL (dropdown; sama dengan Priority di detail).'],
    ['  • Case Type          → Functional / Regression / Smoke / Other (sama dengan select Type di detail).'],
    ['  • Polarity           → POSITIVE (Positif / happy path) / NEGATIVE (Negatif / error path; default POSITIVE).'],
    ['  • Tags               → Pisahkan dengan koma, maks 20 (otomatis lowercase, mis. login, auth).'],
    ['  • Step #             → Nomor urut step (1, 2, 3, …; tidak boleh dobel dalam 1 case).'],
    ['  • Step Type          → Dropdown: NAVIGATE, CLICK, FILL, …'],
    ['  • Step Description   → Aksi step (wajib).'],
    ['  • Step Expected Result → Apa yang harus terlihat setelah step (opsional).'],
    ['  • Selector / Value   → Sesuai tipe step (kosongkan jika tidak perlu).'],
    ['  • Metadata (JSON)    → Opsional, harus JSON valid (mis. {"maxRetries":2}).'],
    [''],
    ['BARIS BERIKUTNYA:'],
    ['  Kosongkan kolom Folder Path … Tags. Isi hanya Step # dst.'],
    ['  Case baru dimulai lagi ketika Case Name diisi.'],
    [''],
    ['COMPATIBILITY:'],
    ['  Format lama masih bisa diimport: Feature Folder (flat), Severity, Case Type "Sanity" (→ Other),'],
    ['  Scenario Name, Type. Header tidak peka huruf besar/kecil.'],
    [''],
    ['STEP TYPE:'],
    ...VALID_TYPES.map((t) => [`    • ${t.padEnd(16)} — ${typeDesc(t)}`]),
    [''],
    ['TIPS:'],
    ['  • Warna baris berbeda = case berbeda (contoh visual)'],
    ['  • Jangan ubah nama header di baris 1'],
    ['  • Simpan sebagai .xlsx lalu Upload di Cases → Create → Import Excel'],
  ]

  guideLines.forEach((line, i) => {
    const row = guideWs.addRow(line)
    if (i === 0) row.getCell(1).font = { bold: true, size: 13, color: { argb: 'FF0F766E' } }
    else if (
      line[0]?.startsWith('STRUKTUR') ||
      line[0]?.startsWith('CARA') ||
      line[0]?.startsWith('BARIS') ||
      line[0]?.startsWith('COMPAT') ||
      line[0]?.startsWith('STEP TYPE') ||
      line[0]?.startsWith('TIPS')
    ) {
      row.getCell(1).font = { bold: true }
    }
  })

  const buf = await workbook.xlsx.writeBuffer()
  return Buffer.from(buf)
}

function typeDesc(type) {
  const map = {
    NAVIGATE: 'Buka URL/halaman',
    CLICK: 'Klik elemen',
    FILL: 'Isi input / form',
    SCREENSHOT: 'Ambil screenshot',
    WAIT: 'Tunggu (ms atau elemen muncul)',
    ASSERTION: 'Verifikasi kondisi / teks',
    API_CALL: 'Panggil API endpoint',
    HOVER: 'Hover mouse ke elemen',
    SCROLL: 'Scroll halaman',
    FILE_UPLOAD: 'Upload file',
    DRAG: 'Drag & drop elemen',
    MOCK_ROUTE: 'Mock network request',
  }
  return map[type] || ''
}
