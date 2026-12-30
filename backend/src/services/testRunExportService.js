/**
 * Test Run report export — Excel (.xlsx) and PDF (via HTML → Chromium).
 */
import ExcelJS from 'exceljs'
import fs from 'fs/promises'
import path from 'path'
import { getTestRun, listRelatedIssuesForRun } from './testRunService.js'
import { reportService } from './reportService.js'
import { ISSUE_ATTACHMENTS_DIR } from './issueAttachmentService.js'

const INLINE_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'])
const MAX_INLINE_IMAGES_PER_ISSUE = 4
const MAX_INLINE_IMAGE_BYTES = 10 * 1024 * 1024

/**
 * Inline bug screenshot attachments as data URLs so the PDF (rendered via
 * setContent, no base URL) can display them in the Related bugs section.
 */
async function inlineIssueImages(issues = []) {
  let budget = MAX_INLINE_IMAGE_BYTES
  const out = []
  for (const issue of issues) {
    let images = 0
    const attachments = []
    for (const a of issue.attachments || []) {
      const mime = String(a.mimeType || '').toLowerCase()
      let dataUrl = null
      if (
        INLINE_IMAGE_TYPES.has(mime) &&
        a.filename &&
        images < MAX_INLINE_IMAGES_PER_ISSUE &&
        budget > 0
      ) {
        try {
          const buf = await fs.readFile(path.join(ISSUE_ATTACHMENTS_DIR, issue.id, a.filename))
          if (buf.length > 0 && buf.length <= budget) {
            budget -= buf.length
            images += 1
            dataUrl = `data:${mime};base64,${buf.toString('base64')}`
          }
        } catch {
          // File missing on disk — keep the attachment name in the report.
        }
      }
      attachments.push({
        id: a.id,
        originalName: a.originalName,
        mimeType: a.mimeType,
        dataUrl,
      })
    }
    out.push({ ...issue, attachments })
  }
  return out
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatWhen(value) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString('id-ID')
  } catch {
    return String(value)
  }
}

function groupByFolder(items = []) {
  const map = new Map()
  for (const item of items) {
    const folder = item.scenario?.folder
    const key = folder?.id || '__unfiled__'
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

function statusColor(status) {
  switch (status) {
    case 'PASSED':
      return '#059669'
    case 'FAILED':
      return '#DC2626'
    case 'BLOCKED':
      return '#B45309'
    case 'SKIPPED':
      return '#64748B'
    default:
      return '#94A3B8'
  }
}

/** Human-readable result label — never P/F/B/S abbreviations */
function statusLabel(status) {
  switch (String(status || '').toUpperCase()) {
    case 'PASSED':
      return 'Passed'
    case 'FAILED':
      return 'Failed'
    case 'BLOCKED':
      return 'Blocked'
    case 'SKIPPED':
      return 'Skipped'
    case 'NOT_RUN':
      return 'Not run'
    default:
      return status || 'Not run'
  }
}

export function issueStatusLabel(status) {
  switch (String(status || '').toUpperCase()) {
    case 'OPEN':
      return 'Open'
    case 'IN_PROGRESS':
      return 'In progress'
    case 'RESOLVED':
      return 'Resolved'
    case 'CLOSED':
      return 'Closed'
    default:
      return status || 'Open'
  }
}

function severityLabel(severity) {
  const s = String(severity || 'MEDIUM').toUpperCase()
  if (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(s)) {
    return s.charAt(0) + s.slice(1).toLowerCase()
  }
  return s
}

function issueAttachmentsHtml(issue) {
  const attachments = issue.attachments || []
  if (!attachments.length) return ''
  const items = attachments
    .map((a) =>
      a.dataUrl
        ? `<img class="bug-img sc-thumb" src="${a.dataUrl}" alt="${escapeHtml(
            a.originalName || 'attachment'
          )}"/>`
        : `<span class="bug-file">${escapeHtml(a.originalName || 'Attachment')}</span>`
    )
    .join('')
  return `<div class="bug-files">${items}</div>`
}

function severityColor(severity) {
  switch (String(severity || '').toUpperCase()) {
    case 'CRITICAL':
      return '#B91C1C'
    case 'HIGH':
      return '#DC2626'
    case 'MEDIUM':
      return '#D97706'
    case 'LOW':
      return '#2563EB'
    default:
      return '#64748B'
  }
}

export async function buildTestRunExcel(userId, runId, { role } = {}) {
  const run = await getTestRun(userId, runId, { role })
  const issues = await listRelatedIssuesForRun(userId, run)
  const p = run.progress || {}

  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Test Sambil Ngopi'
  workbook.created = new Date()

  const summary = workbook.addWorksheet('Summary', {
    views: [{ state: 'frozen', ySplit: 1 }],
  })
  summary.columns = [
    { header: 'Field', key: 'field', width: 22 },
    { header: 'Value', key: 'value', width: 48 },
  ]
  summary.getRow(1).font = { bold: true }
  summary.addRows([
    { field: 'Title', value: run.title },
    { field: 'Status', value: run.status },
    { field: 'Created', value: formatWhen(run.createdAt) },
    { field: 'Closed', value: formatWhen(run.closedAt) },
    { field: 'Created by', value: run.createdBy?.name || run.createdBy?.email || '' },
    { field: 'Total cases', value: p.total ?? 0 },
    { field: 'Passed', value: p.passed ?? 0 },
    { field: 'Failed', value: p.failed ?? 0 },
    { field: 'Blocked', value: p.blocked ?? 0 },
    { field: 'Skipped', value: p.skipped ?? 0 },
    { field: 'Not run', value: p.notRun ?? 0 },
    { field: 'Progress %', value: p.percentComplete ?? 0 },
    { field: 'Related bugs', value: issues.length },
  ])

  const cases = workbook.addWorksheet('Cases', {
    views: [{ state: 'frozen', ySplit: 1 }],
  })
  cases.columns = [
    { header: '#', key: 'num', width: 6 },
    { header: 'Feature folder', key: 'folder', width: 28 },
    { header: 'Test case', key: 'name', width: 40 },
    { header: 'Code', key: 'code', width: 14 },
    { header: 'Priority', key: 'priority', width: 12 },
    { header: 'Type', key: 'type', width: 14 },
    { header: 'PIC', key: 'pic', width: 22 },
    { header: 'Result', key: 'result', width: 12 },
    { header: 'Notes', key: 'notes', width: 36 },
  ]
  cases.getRow(1).font = { bold: true }
  cases.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE2E8F0' },
  }

  const groups = groupByFolder(run.items || [])
  let n = 0
  for (const group of groups) {
    for (const item of group.items) {
      n += 1
      cases.addRow({
        num: n,
        folder: group.label,
        name: item.scenario?.name || '',
        code: item.scenario?.scenarioCode || '',
        priority: item.scenario?.priority || '',
        type: item.scenario?.caseType || '',
        pic: item.assignee?.name || item.assignee?.email || '',
        result: statusLabel(item.status),
        notes: item.notes || '',
      })
    }
  }

  const bugs = workbook.addWorksheet('Bugs', {
    views: [{ state: 'frozen', ySplit: 1 }],
  })
  bugs.columns = [
    { header: '#', key: 'num', width: 6 },
    { header: 'Title', key: 'title', width: 40 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Status', key: 'status', width: 14 },
    { header: 'Source', key: 'source', width: 10 },
    { header: 'Test case', key: 'caseName', width: 36 },
    { header: 'Step', key: 'step', width: 8 },
    { header: 'Description', key: 'description', width: 48 },
    { header: 'Attachments', key: 'attachments', width: 32 },
    { header: 'Created', key: 'created', width: 22 },
  ]
  bugs.getRow(1).font = { bold: true }
  bugs.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE2E8F0' },
  }
  if (issues.length === 0) {
    bugs.addRow({
      num: '',
      title: 'No related bugs for cases in this run',
      severity: '',
      status: '',
      source: '',
      caseName: '',
      step: '',
      description: '',
      attachments: '',
      created: '',
    })
  } else {
    issues.forEach((issue, idx) => {
      bugs.addRow({
        num: idx + 1,
        title: issue.title,
        severity: severityLabel(issue.severity),
        status: issueStatusLabel(issue.status),
        source: issue.source || 'AUTO',
        caseName: issue.scenario?.name || '',
        step: issue.stepNumber ?? '',
        description: issue.description || '',
        attachments: (issue.attachments || [])
          .map((a) => a.originalName || 'Attachment')
          .join(', '),
        created: formatWhen(issue.createdAt),
      })
    })
  }

  return {
    buffer: await workbook.xlsx.writeBuffer(),
    filename: `test-run-${slugify(run.title)}-${run.id.slice(0, 8)}.xlsx`,
    run,
  }
}

function buildTestRunHtml(run, issues = []) {
  const p = run.progress || {}
  const groups = groupByFolder(run.items || [])
  const pct = p.percentComplete ?? 0
  const bugList = issues || []

  const rowsHtml = groups
    .map((group) => {
      const header = `<tr class="group"><td colspan="5">${escapeHtml(group.label)} (${group.items.length})</td></tr>`
      const body = group.items
        .map((item, idx) => {
          const color = statusColor(item.status)
          const label = statusLabel(item.status)
          return `<tr>
            <td class="num">${idx + 1}</td>
            <td>
              <div class="name">${escapeHtml(item.scenario?.name || '—')}</div>
              <div class="meta">${escapeHtml(item.scenario?.priority || '')} · ${escapeHtml(item.scenario?.caseType || '')}</div>
            </td>
            <td>${escapeHtml(item.assignee?.name || item.assignee?.email || '—')}</td>
            <td><span class="badge" style="color:${color};border-color:${color}33;background:${color}14">${escapeHtml(label)}</span></td>
            <td class="notes">${escapeHtml(item.notes || '')}</td>
          </tr>`
        })
        .join('')
      return header + body
    })
    .join('')

  const statChip = (count, label, color) =>
    `<span class="stat" style="color:${color};border-color:${color}33;background:${color}14">${count} ${escapeHtml(label)}</span>`

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<title>${escapeHtml(run.title)} — Test Run Report</title>
<style>
  body{font-family:Segoe UI,system-ui,sans-serif;color:#0f172a;margin:0;padding:24px;background:#fff}
  h1{font-size:22px;margin:0 0 4px}
  .sub{color:#64748b;font-size:12px;margin:0 0 16px}
  .stats{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:12px;font-size:12px}
  .stat{display:inline-block;font-weight:700;font-size:11px;padding:4px 10px;border-radius:999px;border:1px solid}
  .pct{font-weight:600;color:#475569;margin-left:4px}
  .bar{height:8px;background:#e2e8f0;border-radius:999px;overflow:hidden;margin-bottom:20px}
  .bar>i{display:block;height:100%;background:#0d9488;width:${pct}%}
  table{width:100%;border-collapse:collapse;font-size:12px}
  th{text-align:left;font-size:10px;text-transform:uppercase;letter-spacing:.04em;color:#64748b;border-bottom:1px solid #e2e8f0;padding:8px 6px}
  td{border-bottom:1px solid #f1f5f9;padding:8px 6px;vertical-align:top}
  tr.group td{background:#f8fafc;font-weight:600;padding:10px 6px}
  .num{color:#94a3b8;width:28px}
  .name{font-weight:600}
  .meta{color:#94a3b8;font-size:10px;margin-top:2px}
  .notes{color:#64748b;max-width:180px}
  .badge{display:inline-block;font-weight:700;font-size:10px;padding:2px 8px;border-radius:999px;border:1px solid}
  .section{margin-top:28px}
  .section h2{font-size:14px;margin:0 0 10px;color:#0f172a}
  .bug-empty{font-size:12px;color:#64748b;padding:8px 0}
  .bug-files{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
  .bug-img{max-width:210px;max-height:150px;border:1px solid #e2e8f0;border-radius:6px;object-fit:cover;background:#f8fafc}
  .bug-file{font-size:10px;color:#475569;border:1px solid #e2e8f0;border-radius:6px;padding:2px 6px;background:#f8fafc}
  .foot{margin-top:20px;font-size:10px;color:#94a3b8}
</style>
</head>
<body>
  <h1>${escapeHtml(run.title)}</h1>
  <p class="sub">Test Run report · ${escapeHtml(run.status)} · Generated ${escapeHtml(formatWhen(new Date()))}</p>
  <div class="stats">
    ${statChip(p.passed || 0, 'Passed', '#059669')}
    ${statChip(p.failed || 0, 'Failed', '#DC2626')}
    ${statChip(p.blocked || 0, 'Blocked', '#B45309')}
    ${statChip(p.skipped || 0, 'Skipped', '#64748B')}
    ${statChip(p.notRun || 0, 'Not run', '#94A3B8')}
    ${statChip(bugList.length, 'Bugs', '#BE123C')}
    <span class="pct">${pct}%</span>
  </div>
  <div class="bar"><i></i></div>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Test case</th>
        <th>PIC</th>
        <th>Result</th>
        <th>Notes</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="5">Belum ada case</td></tr>'}
    </tbody>
  </table>
  <div class="section">
    <h2>Related bugs (${bugList.length})</h2>
    ${
      bugList.length === 0
        ? '<p class="bug-empty">Tidak ada bug terkait case di run ini.</p>'
        : `<table>
      <thead>
        <tr>
          <th>#</th>
          <th>Bug</th>
          <th>Severity</th>
          <th>Status</th>
          <th>Test case</th>
        </tr>
      </thead>
      <tbody>
        ${bugList
          .map((issue, idx) => {
            const sev = severityColor(issue.severity)
            return `<tr>
            <td class="num">${idx + 1}</td>
            <td>
              <div class="name">${escapeHtml(issue.title)}</div>
              <div class="meta">${escapeHtml(issue.source || 'AUTO')}${
                issue.stepNumber != null ? ` · step ${issue.stepNumber}` : ''
              }</div>
              ${
                issue.description
                  ? `<div class="notes">${escapeHtml(issue.description)}</div>`
                  : ''
              }
              ${issueAttachmentsHtml(issue)}
            </td>
            <td><span class="badge" style="color:${sev};border-color:${sev}33;background:${sev}14">${escapeHtml(
              severityLabel(issue.severity)
            )}</span></td>
            <td>${escapeHtml(issueStatusLabel(issue.status))}</td>
            <td>${escapeHtml(issue.scenario?.name || '—')}</td>
          </tr>`
          })
          .join('')}
      </tbody>
    </table>`
    }
  </div>
  <p class="foot">Test Sambil Ngopi · ${escapeHtml(run.createdBy?.name || run.createdBy?.email || '')}</p>
</body>
</html>`
}

export async function buildTestRunPdf(userId, runId, { role } = {}) {
  const run = await getTestRun(userId, runId, { role })
  const issues = await listRelatedIssuesForRun(userId, run)
  const html = buildTestRunHtml(run, await inlineIssueImages(issues))
  const buffer = await reportService.buildPdf(html)
  return {
    buffer,
    filename: `test-run-${slugify(run.title)}-${run.id.slice(0, 8)}.pdf`,
    run,
  }
}

function slugify(value) {
  return String(value || 'run')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'run'
}
