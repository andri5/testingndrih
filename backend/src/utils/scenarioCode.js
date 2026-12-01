/**
 * Scenario codes: {PROJECT}-{#####}
 * Example: ERISP-00042, TSN-00017 (unfiled / no project)
 *
 * Prefix comes from the root feature-folder (project). Sequence is global per prefix.
 */

const NEW_CODE_RE = /^[A-Z][A-Z0-9]{1,5}-\d{5}$/
const NOISE_WORDS = new Set(['APL', 'APP', 'APLIKASI', 'THE', 'AND', 'OF', 'A', 'AN', 'PT', 'CV'])

export function isNewScenarioCodeFormat(code) {
  return Boolean(code && NEW_CODE_RE.test(String(code)))
}

/**
 * Derive a short stable prefix from a project (root folder) name.
 * "Apl. Erispro" → ERISP · "Demo" → DEMO · empty → TSN
 */
export function projectPrefixFromName(name = '') {
  const cleaned = String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()

  const words = cleaned.split(/\s+/).filter((w) => w && !NOISE_WORDS.has(w))
  if (!words.length) return 'TSN'

  // Single token: take up to 5 chars (ERISPRO → ERISP)
  if (words.length === 1) {
    return words[0].slice(0, 5) || 'TSN'
  }

  // Multi-word: prefer first significant word, else acronym of up to 4 words
  const primary = words[0].slice(0, 5)
  if (primary.length >= 3) return primary
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join('')
    .slice(0, 5)
}

export function formatScenarioCode(prefix, seq) {
  const p = String(prefix || 'TSN')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6) || 'TSN'
  const n = Math.max(1, Number(seq) || 1)
  return `${p}-${String(n).padStart(5, '0')}`
}

/**
 * Walk folder → root project folder (parentId null).
 */
export async function resolveProjectRoot(prisma, { folderId = null, userId = null } = {}) {
  if (!folderId) return null
  let currentId = folderId
  let root = null
  const seen = new Set()
  while (currentId) {
    if (seen.has(currentId)) break
    seen.add(currentId)
    const folder = await prisma.scenarioFolder.findFirst({
      where: userId ? { id: currentId, userId } : { id: currentId },
      select: { id: true, parentId: true, name: true },
    })
    if (!folder) break
    root = folder
    currentId = folder.parentId
  }
  return root
}

export async function resolveProjectPrefix(prisma, { folderId = null, userId = null, projectName = null } = {}) {
  if (projectName) return projectPrefixFromName(projectName)
  const root = await resolveProjectRoot(prisma, { folderId, userId })
  return projectPrefixFromName(root?.name)
}

async function maxSeqForPrefix(prisma, prefix) {
  const rows = await prisma.scenario.findMany({
    where: { scenarioCode: { startsWith: `${prefix}-` } },
    select: { scenarioCode: true },
  })
  let max = 0
  const re = new RegExp(`^${prefix}-(\\d+)$`)
  for (const row of rows) {
    const m = String(row.scenarioCode || '').match(re)
    if (m) max = Math.max(max, parseInt(m[1], 10))
  }
  return max
}

/**
 * Allocate next code for a project (or TSN if unfiled).
 * Accepts legacy `(prisma, name)` or `(prisma, { folderId, userId, projectName })`.
 */
export async function allocateScenarioCode(prisma, nameOrOpts = {}, maybeOpts = {}) {
  const opts =
    typeof nameOrOpts === 'string'
      ? { ...(maybeOpts || {}) }
      : nameOrOpts && typeof nameOrOpts === 'object'
        ? nameOrOpts
        : {}

  const prefix = await resolveProjectPrefix(prisma, opts)
  let seq = (await maxSeqForPrefix(prisma, prefix)) + 1

  for (let i = 0; i < 30; i += 1) {
    const code = formatScenarioCode(prefix, seq + i)
    const existing = await prisma.scenario.findUnique({
      where: { scenarioCode: code },
      select: { id: true },
    })
    if (!existing) return code
  }

  // Extremely unlikely fallback
  const fallback = `TSN-${Date.now().toString(36).toUpperCase().slice(-5)}`
  return fallback.slice(0, 12)
}

/**
 * One-shot / startup: rewrite legacy TSN-SLUG-HEX codes to PROJECT-#####.
 * Idempotent — skips codes already in the new format.
 */
export async function reassignLegacyScenarioCodes(prisma) {
  const all = await prisma.scenario.findMany({
    select: { id: true, scenarioCode: true, folderId: true, userId: true, createdAt: true },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
  })

  const legacy = all.filter((s) => !isNewScenarioCodeFormat(s.scenarioCode))
  if (!legacy.length) return { updated: 0, total: all.length }

  // Free legacy unique values first (avoid collisions while rewriting)
  for (const s of legacy) {
    await prisma.scenario.update({
      where: { id: s.id },
      data: { scenarioCode: `TMP-${s.id.replace(/[^a-zA-Z0-9]/g, '').slice(-10).toUpperCase()}` },
    })
  }

  const seqMap = new Map()
  const kept = await prisma.scenario.findMany({
    where: { NOT: { scenarioCode: { startsWith: 'TMP-' } } },
    select: { scenarioCode: true },
  })
  for (const row of kept) {
    const m = String(row.scenarioCode || '').match(/^([A-Z][A-Z0-9]{1,5})-(\d{5})$/)
    if (m) {
      const n = parseInt(m[2], 10)
      seqMap.set(m[1], Math.max(seqMap.get(m[1]) || 0, n))
    }
  }

  let updated = 0
  for (const s of legacy) {
    const prefix = await resolveProjectPrefix(prisma, {
      folderId: s.folderId,
      userId: s.userId,
    })
    const next = (seqMap.get(prefix) || 0) + 1
    seqMap.set(prefix, next)
    const code = formatScenarioCode(prefix, next)
    await prisma.scenario.update({
      where: { id: s.id },
      data: { scenarioCode: code },
    })
    updated += 1
  }

  return { updated, total: all.length }
}
