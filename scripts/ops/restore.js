#!/usr/bin/env node
/**
 * Restore a backup produced by scripts/ops/backup.js.
 *
 * Usage:
 *   npm run restore -- --dir <backupDir> --yes
 *   node scripts/ops/restore.js --dir backups/2026-12-16_01-00-00 --db testingndrih --uploads ./backend/uploads --yes
 *
 * Options:
 *   --dir <path>       backup folder (default: newest under BACKUP_DIR / <repo>/backups)
 *   --db <name>        target database (default DB_NAME / testingndrih)
 *   --uploads <dir>    target uploads dir (default UPLOADS_DIR / <repo>/backend/uploads)
 *   --skip-db          skip database restore
 *   --skip-uploads     skip uploads restore
 *   --yes              required confirmation (overwrites data)
 *
 * Env: BACKUP_DIR, DB_CONTAINER_NAME, DB_USER, DB_NAME, UPLOADS_DIR
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')

function parseArgs(argv) {
  const args = { yes: false, skipDb: false, skipUploads: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--yes' || a === '-y') args.yes = true
    else if (a === '--skip-db') args.skipDb = true
    else if (a === '--skip-uploads') args.skipUploads = true
    else if (a === '--dir') args.dir = argv[++i]
    else if (a === '--db') args.db = argv[++i]
    else if (a === '--uploads') args.uploads = argv[++i]
    else if (a === '--help' || a === '-h') args.help = true
    else {
      console.error(`Unknown argument: ${a}`)
      process.exit(2)
    }
  }
  return args
}

function latestBackupDir(root) {
  if (!fs.existsSync(root)) return null
  const dirs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((e) => e.isDirectory() && /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/.test(e.name))
    .map((e) => e.name)
    .sort()
  return dirs.length ? path.join(root, dirs[dirs.length - 1]) : null
}

function restoreDatabase(dumpFile, { container, user, database }) {
  return new Promise((resolve, reject) => {
    console.log(`[restore] Restoring DB dump into "${database}" (container ${container})...`)
    const child = spawn(
      'docker',
      [
        'exec',
        '-i',
        container,
        'pg_restore',
        '-U',
        user,
        '-d',
        database,
        '--clean',
        '--if-exists',
        '--no-owner',
        '--no-privileges',
      ],
      { stdio: ['pipe', 'inherit', 'pipe'] }
    )
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
      if (stderr.length > 4000) stderr = stderr.slice(-4000)
    })
    fs.createReadStream(dumpFile).pipe(child.stdin)
    child.on('error', (err) => reject(new Error(`docker exec failed: ${err.message}`)))
    child.on('close', (code) => {
      if (code === 0) return resolve()
      reject(new Error(`pg_restore exited with code ${code}${stderr ? `\n${stderr.trim()}` : ''}`))
    })
  })
}

function restoreUploads(srcDir, targetDir) {
  console.log(`[restore] Copying uploads → ${targetDir}...`)
  fs.mkdirSync(targetDir, { recursive: true })
  fs.cpSync(srcDir, targetDir, { recursive: true })
}

function printHelp() {
  console.log(
    [
      'Restore backup (database + uploads).',
      '',
      'Options:',
      '  --dir <path>     Backup folder (default: newest under BACKUP_DIR)',
      '  --db <name>      Target database (default DB_NAME / testingndrih)',
      '  --uploads <dir>  Target uploads dir (default UPLOADS_DIR / backend/uploads)',
      '  --skip-db        Skip database restore',
      '  --skip-uploads   Skip uploads restore',
      '  --yes            Confirm overwrite (required)',
    ].join('\n')
  )
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  if (args.help) {
    printHelp()
    return
  }

  const backupRoot = path.resolve(process.env.BACKUP_DIR || path.join(REPO_ROOT, 'backups'))
  const dir = args.dir ? path.resolve(args.dir) : latestBackupDir(backupRoot)
  if (!dir || !fs.existsSync(dir)) {
    console.error(
      `[restore] Backup folder not found${args.dir ? `: ${args.dir}` : ` under ${backupRoot}`}`
    )
    process.exitCode = 1
    return
  }

  const container = process.env.DB_CONTAINER_NAME || 'testingndrih-db'
  const user = process.env.DB_USER || 'testingndrih_user'
  const database = args.db || process.env.DB_NAME || 'testingndrih'
  const uploadsTarget = path.resolve(
    args.uploads || process.env.UPLOADS_DIR || path.join(REPO_ROOT, 'backend/uploads')
  )
  const dumpFile = path.join(dir, 'db.dump')
  const uploadsSource = path.join(dir, 'uploads')
  const doDb = !args.skipDb && fs.existsSync(dumpFile)
  const doUploads = !args.skipUploads && fs.existsSync(uploadsSource)

  console.log(`[restore] Source: ${dir}`)
  console.log(
    `[restore] Plan: db=${doDb ? database : 'skip'} · uploads=${doUploads ? uploadsTarget : 'skip'}`
  )
  if (!doDb && !doUploads) {
    console.error('[restore] Nothing to restore (no db.dump / uploads in backup, or both skipped)')
    process.exitCode = 1
    return
  }
  if (!args.yes) {
    console.error(
      '[restore] Refusing to overwrite data without --yes. Re-run with --yes after checking the plan above.'
    )
    process.exitCode = 1
    return
  }

  if (doDb) await restoreDatabase(dumpFile, { container, user, database })
  if (doUploads) restoreUploads(uploadsSource, uploadsTarget)
  console.log('[restore] Done. Verify the app (health check + spot-check data).')
}

main().catch((err) => {
  console.error(`[restore] FAILED: ${err.message}`)
  process.exitCode = 1
})
