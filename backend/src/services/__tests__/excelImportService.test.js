import ExcelJS from 'exceljs'
import {
  parseExcelFile,
  generateTemplateExcel,
  createScenariosFromParsedData,
} from '../excelImportService'
import { prisma } from '../../lib/prisma.js'

jest.mock('../../lib/prisma.js', () => ({
  prisma: { $transaction: jest.fn() },
}))

async function buildWorkbookBuffer(rows, sheetName = 'Sheet1') {
  const workbook = new ExcelJS.Workbook()
  const ws = workbook.addWorksheet(sheetName)
  rows.forEach((row) => ws.addRow(row))
  return Buffer.from(await workbook.xlsx.writeBuffer())
}

const TEMPLATE_HEADERS = [
  'Folder Path',
  'Case Name',
  'Description',
  'Base URL',
  'Precondition',
  'Case Expected Result',
  'Priority',
  'Case Type',
  'Polarity',
  'Tags',
  'Step #',
  'Step Type',
  'Step Description',
  'Step Expected Result',
  'Selector',
  'Value',
  'Metadata (JSON)',
]

describe('excelImportService', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('generateTemplateExcel', () => {
    it('generates a template aligned with the current app columns', async () => {
      const buffer = await generateTemplateExcel()
      expect(Buffer.isBuffer(buffer)).toBe(true)

      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.load(buffer)

      expect(workbook.worksheets.map((w) => w.name)).toEqual(['Template', 'Petunjuk'])

      const ws = workbook.getWorksheet('Template')
      const headers = []
      ws.getRow(1).eachCell((cell) => headers.push(String(cell.value)))
      expect(headers).toEqual(TEMPLATE_HEADERS)

      expect(ws.rowCount).toBeGreaterThan(1)
    })

    it('template can be parsed back (round-trip)', async () => {
      const buffer = await generateTemplateExcel()
      const parsed = await parseExcelFile(buffer)

      expect(parsed.success).toBe(true)
      expect(parsed.totalScenarios).toBe(2)
      expect(parsed.totalSteps).toBe(9)

      const [valid, invalid] = parsed.scenarios
      expect(valid.name).toBe('Login valid')
      expect(valid.featureFolder).toBe('eRispro / Auth / Login')
      expect(valid.url).toBe('https://app.example.com')
      expect(valid.priority).toBe('HIGH')
      expect(valid.caseType).toBe('Functional')
      expect(valid.polarity).toBe('POSITIVE')
      expect(valid.tags).toEqual(['login', 'auth', 'smoke'])
      expect(valid.steps).toHaveLength(5)
      const clickStep = valid.steps.find((s) => s.type === 'CLICK')
      expect(clickStep.metadata).toBe(JSON.stringify({ maxRetries: 2 }))

      expect(invalid.name).toBe('Login invalid')
      expect(invalid.polarity).toBe('NEGATIVE')
      expect(invalid.tags).toEqual(['login', 'auth', 'negative'])
      expect(invalid.steps).toHaveLength(4)
    })
  })

  describe('parseExcelFile', () => {
    it('accepts legacy headers (Scenario Name / Type / Severity / Scenario Type)', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Feature Folder', 'Scenario Name', 'Scenario Type', 'Severity', 'Base URL', 'Type', 'Step #', 'Step Description'],
        ['Login', 'Legacy case', 'NEGATIVE', 'CRITICAL', 'example.com', 'CLICK', 1, 'Klik tombol'],
      ])

      const parsed = await parseExcelFile(buffer)
      expect(parsed.totalScenarios).toBe(1)
      const sc = parsed.scenarios[0]
      expect(sc.name).toBe('Legacy case')
      expect(sc.featureFolder).toBe('Login')
      expect(sc.polarity).toBe('NEGATIVE')
      expect(sc.priority).toBe('CRITICAL')
      expect(sc.url).toBe('https://example.com')
      expect(sc.caseType).toBe('Functional')
      expect(sc.steps[0]).toMatchObject({
        stepNumber: 1,
        type: 'CLICK',
        description: 'Klik tombol',
      })
    })

    it('allows empty Base URL (same as app create-case form)', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Case Name', 'Step #', 'Step Type', 'Step Description'],
        ['Tanpa URL', 1, 'NAVIGATE', 'Buka aplikasi'],
      ])

      const parsed = await parseExcelFile(buffer)
      expect(parsed.scenarios[0].url).toBe('')
      expect(parsed.totalSteps).toBe(1)
    })

    it('matches headers case-insensitively', async () => {
      const buffer = await buildWorkbookBuffer([
        ['case name', 'step #', 'step type', 'step description'],
        ['Case lowercase', 1, 'NAVIGATE', 'Buka halaman'],
      ])

      const parsed = await parseExcelFile(buffer)
      expect(parsed.scenarios[0].name).toBe('Case lowercase')
    })

    it('maps legacy Case Type "Sanity" to Other', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Case Name', 'Case Type', 'Step #', 'Step Type', 'Step Description'],
        ['Sanity case', 'Sanity', 1, 'NAVIGATE', 'Buka halaman'],
      ])

      const parsed = await parseExcelFile(buffer)
      expect(parsed.scenarios[0].caseType).toBe('Other')
    })

    it('normalizes tags (lowercase, unique, comma-separated)', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Case Name', 'Tags', 'Step #', 'Step Type', 'Step Description'],
        ['Tag case', 'Auth, login, auth,  SMOKE ', 1, 'NAVIGATE', 'Buka halaman'],
      ])

      const parsed = await parseExcelFile(buffer)
      expect(parsed.scenarios[0].tags).toEqual(['auth', 'login', 'smoke'])
    })

    it('rejects folder path deeper than 5 levels', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Folder Path', 'Case Name', 'Step #', 'Step Type', 'Step Description'],
        ['A / B / C / D / E / F', 'Terlalu dalam', 1, 'NAVIGATE', 'Buka'],
      ])

      await expect(parseExcelFile(buffer)).rejects.toThrow(/maksimal 5 level/i)
    })

    it('rejects invalid step type', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Case Name', 'Step #', 'Step Type', 'Step Description'],
        ['Invalid type', 1, 'FLY', 'Terbang'],
      ])

      await expect(parseExcelFile(buffer)).rejects.toThrow(/Step Type "FLY" is invalid/)
    })

    it('rejects step before a case name', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Case Name', 'Step #', 'Step Type', 'Step Description'],
        ['', 1, 'NAVIGATE', 'Buka'],
      ])

      await expect(parseExcelFile(buffer)).rejects.toThrow(/Step found before a Case Name/)
    })

    it('rejects duplicate step numbers within a case', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Case Name', 'Step #', 'Step Type', 'Step Description'],
        ['Dup step', 1, 'NAVIGATE', 'Buka'],
        ['', 1, 'CLICK', 'Klik'],
      ])

      await expect(parseExcelFile(buffer)).rejects.toThrow(/Duplicate Step # 1/)
    })

    it('rejects invalid metadata JSON', async () => {
      const buffer = await buildWorkbookBuffer([
        ['Case Name', 'Step #', 'Step Type', 'Step Description', 'Metadata (JSON)'],
        ['Bad meta', 1, 'CLICK', 'Klik', '{not-json}'],
      ])

      await expect(parseExcelFile(buffer)).rejects.toThrow(/Metadata.*valid JSON/)
    })
  })

  describe('createScenariosFromParsedData', () => {
    function buildFakeTx() {
      const folders = []
      let scenarioSeq = 0
      let stepSeq = 0

      const tx = {
        scenarioFolder: {
          findFirst: jest.fn(async ({ where }) => {
            if (where.id) {
              return folders.find((f) => f.id === where.id && f.userId === where.userId) || null
            }
            return (
              folders.find(
                (f) =>
                  f.userId === where.userId &&
                  f.name === where.name &&
                  (f.parentId ?? null) === (where.parentId ?? null)
              ) || null
            )
          }),
          count: jest.fn(
            async ({ where }) =>
              folders.filter(
                (f) => f.userId === where.userId && (f.parentId ?? null) === (where.parentId ?? null)
              ).length
          ),
          create: jest.fn(async ({ data }) => {
            const folder = { id: `folder-${folders.length + 1}`, ...data }
            folders.push(folder)
            return folder
          }),
        },
        scenario: {
          count: jest.fn(async () => 0),
          findMany: jest.fn(async () => []),
          findUnique: jest.fn(async () => null),
          create: jest.fn(async ({ data }) => {
            scenarioSeq += 1
            return { id: `scenario-${scenarioSeq}`, ...data }
          }),
          update: jest.fn(async ({ where, data }) => ({ id: where.id, ...data })),
        },
        testStep: {
          create: jest.fn(async ({ data }) => {
            stepSeq += 1
            return { id: `step-${stepSeq}`, ...data }
          }),
        },
      }

      return { tx, folders }
    }

    it('creates nested folder path, sanitizes rich text, stores tags/polarity/meta/metadata', async () => {
      const { tx, folders } = buildFakeTx()
      prisma.$transaction.mockImplementation(async (cb) => cb(tx))

      const result = await createScenariosFromParsedData('user-1', {
        scenarios: [
          {
            name: 'Case A',
            description: '<b>Bold</b><script>alert(1)</script>',
            url: '',
            featureFolder: 'eRispro / Auth / Login',
            precondition: 'pre <i>x</i>',
            expectedResult: 'exp',
            priority: 'high',
            caseType: 'Sanity',
            polarity: 'negative',
            tags: 'Auth, login, auth',
            steps: [
              {
                stepNumber: 1,
                type: 'CLICK',
                description: 'klik <u>ok</u>',
                expectedResult: 'berhasil',
                selector: '#ok',
                value: null,
                metadata: '{"maxRetries":2}',
              },
            ],
          },
        ],
      })

      expect(result.success).toBe(true)
      expect(result.scenarios[0].stepCount).toBe(1)
      expect(result.scenarios[0].featureFolder).toBe('eRispro / Auth / Login')
      // scenarioCode prefix comes from the root folder (project)
      expect(result.scenarios[0].scenarioCode).toMatch(/^ERISP-\d{5}$/)

      // Nested folders: eRispro → Auth → Login
      expect(folders.map((f) => f.name)).toEqual(['eRispro', 'Auth', 'Login'])
      expect(folders[0].parentId).toBeNull()
      expect(folders[1].parentId).toBe(folders[0].id)
      expect(folders[2].parentId).toBe(folders[1].id)

      expect(tx.scenario.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Case A',
          description: '<b>Bold</b>',
          url: '',
          folderId: folders[2].id,
          precondition: 'pre <i>x</i>',
          expectedResult: 'exp',
          priority: 'HIGH',
          caseType: 'Other',
          polarity: 'NEGATIVE',
          tags: ['auth', 'login'],
          ownerId: 'user-1',
        }),
      })

      expect(tx.testStep.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          stepNumber: 1,
          type: 'CLICK',
          description: 'klik <u>ok</u>',
          expectedResult: 'berhasil',
          selector: '#ok',
          metadata: '{"maxRetries":2}',
        }),
      })
    })

    it('reuses existing folders and falls back to active folder when path is empty', async () => {
      const { tx, folders } = buildFakeTx()
      prisma.$transaction.mockImplementation(async (cb) => cb(tx))

      const base = {
        description: '',
        url: 'https://app.example.com',
        precondition: null,
        expectedResult: null,
        priority: 'MEDIUM',
        caseType: 'Functional',
        polarity: 'POSITIVE',
        tags: '',
        steps: [
          {
            stepNumber: 1,
            type: 'NAVIGATE',
            description: 'Buka',
            expectedResult: null,
            selector: null,
            value: null,
            metadata: null,
          },
        ],
      }

      await createScenariosFromParsedData(
        'user-1',
        {
          scenarios: [
            { ...base, name: 'Case 1', featureFolder: 'eRispro / Auth' },
            { ...base, name: 'Case 2', featureFolder: 'eRispro / Auth' },
            { ...base, name: 'Case 3', featureFolder: null },
          ],
        },
        { folderId: 'active-folder' }
      )

      // Only eRispro + Auth created once
      expect(folders.map((f) => f.name)).toEqual(['eRispro', 'Auth'])

      const createCalls = tx.scenario.create.mock.calls.map((c) => c[0].data)
      expect(createCalls[0].folderId).toBe(folders[1].id)
      expect(createCalls[1].folderId).toBe(folders[1].id)
      expect(createCalls[2].folderId).toBe('active-folder')
    })
  })
})
