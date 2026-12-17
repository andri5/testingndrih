#!/usr/bin/env node
/**
 * Backup database + uploads.
 *
 * Usage:
 *   npm run backup
 *   BACKUP_DIR=/opt/testingndrih/backups node scripts/ops/backup.js
 *   node scripts/ops/backup.js --github-output   (appends dir= / name= to $GITHUB_OUTPUT)
 *
 * Env:
 *   BACKUP_DIR          default <repo>/backups
 *   BACKUP_KEEP_DAYS    default 14 (0 = keep all)
 *   DB_CONTAINER_NAME   default testingndrih-db
 *   DB_USER             default testingndrih_user
 *   DB_NAME             default testingndrih
 *   UPLOADS_DIR         default <repo>/backend/uploads
 *   SKIP_DB=1           skip database dump
 *   SKIP_UPLOADS=1      skip uploads copy
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')

const env = process.env
const BACKUP_DIR = path.resolve(env.BACKUP_DIR || path.join(REPO_ROOT, 'backups'))
const KEEP_DAYS = Number.parseInt(env.BACKUP_KEEP_DAYS ?? '14', 10)
const DB_CONTAINER = env.DB_CONTAINER_NAME || 'testingndrih-db'
const DB_USER = env.DB_USER || 'testingndrih_user'
const DB_NAME = env.DB_NAME || 'testingndrih'
const UPLOADS_DIR = path.resolve(env.UPLOADS_DIR || path.join(REPO_ROOT, 'backend/uploads'))
const SKIP_DB = env.SKIP_DB === '1' || env.SKIP_DB === 'true'
const SKIP_UPLOADS = env.SKIP_UPLOADS === '1' || env.SKIP_UPLOADS === 'true'
const WANT_GITHUB_OUTPUT = process.argv.includes('--github-output')

function timestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(
    date.getHours()
  )}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function dirSize(dir) {
  let total = 0
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) total += dirSize(p)
    else if (entry.isFile()) total += fs.statSync(p).size
  }
  return total
}

function runDocker(args, { stdoutFile } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', args, {
      stdio: ['ignore', stdoutFile ? 'pipe' : 'inherit', 'pipe'],
    })
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
      if (stderr.length > 4000) stderr = stderr.slice(-4000)
    })
    if (stdoutFile) {
      const out = fs.createWriteStream(stdoutFile)
      child.stdout.pipe(out)
    }
    child.on('error', (err) =>
      reject(new Error(`docker ${args[0]} failed to start: ${err.message}`))
    )
    child.on('close', (code) => {
      if (code === 0) return resolve({ stderr })
      return reject(
        new Error(
          `docker ${args.join(' ')} exited with code ${code}${stderr ? `\n${stderr.trim()}` : ''}`
        )
      )
    })
  })
}

async function dumpDatabase(targetFile) {
  console.log(`[backup] Dumping database "${DB_NAME}" from container "${DB_CONTAINER}"...`)
  await runDocker(['exec', DB_CONTAINER, 'pg_dump', '-U', DB_USER, '-d', DB_NAME, '-Fc'], {
    stdoutFile: targetFile,
  })
  const stat = fs.statSync(targetFile)
  if (!stat.size) throw new Error('pg_dump produced an empty file')
  console.log(`[backup] Database dump: db.dump (${formatBytes(stat.size)})`)
  return { file: 'db.dump', size: stat.size }
}

function copyUploads(targetDir) {
  if (!fs.existsSync(UPLOADS_DIR)) {
    console.log(`[backup] Uploads dir not found (${UPLOADS_DIR}) — skipped`)
    return null
  }
  const entries = fs.readdirSync(UPLOADS_DIR).filter((name) => name !== '.gitkeep')
  if (!entries.length) {
    console.log('[backup] Uploads dir is empty — skipped')
    return null
  }
  console.log(`[backup] Copying uploads from ${UPLOADS_DIR}...`)
  fs.cpSync(UPLOADS_DIR, targetDir, { recursive: true })
  const size = dirSize(targetDir)
  console.log(`[backup] Uploads copy: uploads/ (${formatBytes(size)})`)
  return { file: 'uploads/', size }
}

function pruneOldBackups(currentName) {
  if (!Number.isFinite(KEEP_DAYS) || KEEP_DAYS <= 0) return
  const cutoff = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000
  for (const entry of fs.readdirSync(BACKUP_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === currentName) continue
    if (!/^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/.test(entry.name)) continue
    const full = path.join(BACKUP_DIR, entry.name)
    if (fs.statSync(full).mtimeMs < cutoff) {
      fs.rmSync(full, { recursive: true, force: true })
      console.log(`[backup] Pruned old backup: ${entry.name}`)
    }
  }
}

async function main() {
  const name = timestamp()
  const dir = path.join(BACKUP_DIR, name)
  fs.mkdirSync(dir, { recursive: true })
  console.log(`[backup] Target: ${dir}`)

  const manifest = { name, createdAt: new Date().toISOString(), database: null, uploads: null }
  try {
    if (SKIP_DB) console.log('[backup] SKIP_DB set — database dump skipped')
    else manifest.database = await dumpDatabase(path.join(dir, 'db.dump'))

    if (SKIP_UPLOADS) console.log('[backup] SKIP_UPLOADS set — uploads skipped')
    else manifest.uploads = copyUploads(path.join(dir, 'uploads'))

    if (!manifest.database && !manifest.uploads) {
      throw new Error('Nothing was backed up (database and uploads both empty/skipped)')
    }

    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2))
    pruneOldBackups(name)

    if (WANT_GITHUB_OUTPUT && env.GITHUB_OUTPUT) {
      fs.appendFileSync(env.GITHUB_OUTPUT, `dir=${dir}\nname=${name}\n`)
    }
    console.log(`[backup] Done: ${dir}`)
  } catch (err) {
    fs.rmSync(dir, { recursive: true, force: true })
    console.error(`[backup] FAILED: ${err.message}`)
    process.exitCode = 1
  }
}

main()
