# Deployment & Development Workflow

Production: **https://testsambilngopi.my.id**  
App UI: **Test Repository** (icon rail + **feature folders** + scenario table).

Tanpa staging — rilis lewat `main`, dengan **Review deployments** sebelum deploy VPS.

---

## Alur development (sehari-hari)

```
1. Local develop
   frontend :3001  |  backend :5001  |  DB docker :5434
   UI: /scenarios = Test Repository (feature folders, Create menu, DnD)

2. Commit (Conventional Commits)
   feat(scenarios): ...
   fix(ui): ...

3. Push branch → PR ke main
   CI: lint + tests + E2E + commitlint

4. Merge main
   CI hijau → Release (semantic-release) → dispatch Deploy

5. Deploy Production
   Approve "Review deployments" (production-gate)
   Self-hosted runner build/up di VPS
   Health: https://testsambilngopi.my.id/health
```

### Manual deploy cepat (tanpa nunggu release)

GitHub → Actions → **Deploy Production** → Run workflow:

| Input | Nilai tipikal |
|--------|----------------|
| `use_main` | **true** (default) |
| `force_no_cache` | true setelah perubahan UI besar |
| `notify_telegram` | true (satu kartu: commit sejak deploy sukses sebelumnya, maks. 4 poin, + bump versi bila berubah) |

Lalu approve **Review deployments**.

---

## Role access matrix

| Capability | ADMIN | LEAD | USER | VIEWER |
|------------|:-----:|:----:|:----:|:------:|
| Sidebar menus (preset) | All + Admin | QA + Environments | QA core | QA view |
| Cases / folders / steps | R/W | R/W | R/W | **R only** |
| Test runs / executions | R/W | R/W | R/W | **R only** |
| Bugs | R/W | R/W | R/W | **R only** |
| Environments | R/W | R/W | — | — |
| Advanced Tools (smoke/stress/…) | R/W | — | — | — |
| Admin `/admin` | R/W | — | — | — |

Enforced in API via `requireQaWriter` / `requireEnvAccess` / `adminAuth`, and in UI via `canMutateQa` / `canMutateBugs` / `canMutateEnvironments` (`constants/roles.js`).

---

## Product version (`APP_VERSION` / `package.json`)

Versi di Settings = **rilis fitur**, bukan “berapa kali deploy”.  
Jangan naikkan versi tiap push prod supaya tidak spam nomor.

| Jenis perubahan | Naikkan `APP_VERSION`? | Contoh |
|-----------------|------------------------|--------|
| Fitur baru | **Ya** — minor `1.34 → 1.35` | scenario code `ERISP-00042`, share PDF, project filter |
| Bug fix / CR kecil / polish UI | **Tidak** — commit + deploy saja | hapus tombol ganda, rapikan layout panel, sticky footer |
| Breaking / rilis besar | **Ya** — major `2.0.0` | jarang |

Catatan:

- Push prod untuk fix/CR tetap boleh (commit → `main` → Deploy Production + approve).
- Sync `frontend/src/constants/appVersion.js` dengan root `package.json` **hanya** saat bump fitur.
- Conventional commit tetap dipakai (`feat` / `fix` / …); itu untuk history git, terpisah dari keputusan bump product version di atas.
- Workflow **semantic-release** (tag GitHub) boleh jalan dari commit `feat`/`fix`; product version di UI hanya diubah manual saat ada fitur baru yang ingin ditandai di Settings.

---

## Peta UI production (referensi QA)

| Menu (icon rail) | Path | Catatan |
|------------------|------|---------|
| Dashboard | `/dashboard` | Ringkasan |
| Scenarios | `/scenarios` | **Test Repository** + feature folders (1 folder = 1 fitur) |
| Test Runs | `/test-runs` | Multi-case runs by feature; attempt count + Retest; detail: Share + PDF/Excel; public `/share/test-runs/:token` |
| Execution | `/execution` | Run history |
| Environments | `/environments` | Variabel `{{var}}` |
| Reports / Analytics | `/reports`, `/analytics` | Laporan |
| Tools | wrench flyout | Smoke, stress, chains, API, visual, … |
| Settings | `/settings` | Akun & preferensi pribadi |
| Admin | `/admin` | Users, menus, integrations (ADMIN only) |

Create di repository: Manual / Quick Record / Templates / Excel / AI — assign ke **feature folder** aktif.

---

## Branching

| Branch | Peran | Deploy |
|--------|--------|--------|
| `main` | Production | Ya (setelah approval) |
| `feat/*` | Fitur | Tidak |
| `fix/*` | Bugfix | Tidak |
| `hotfix/*` | Darurat | Tidak |

`develop` tidak dipakai.

---

## Semantic commit

```
<type>(<scope opsional>): <deskripsi>
```

| Type | Dampak versi |
|------|----------------|
| `feat` | Minor |
| `fix` | Patch |
| `feat!` / `BREAKING CHANGE:` | Major |
| `docs`, `chore`, `ci`, … | Tidak rilis* |

\*Kecuali breaking. Validasi: Husky + commitlint (PR).

---

## Semantic release

Setelah CI `main` sukses, workflow **Release**:

1. Analisis commit sejak tag terakhir  
2. Tag `vX.Y.Z` + GitHub Release (release notes ada di halaman Releases)  
3. Dispatch **Deploy Production** (`use_main=true`)

Release tidak push commit ke `main` (branch dilindungi: wajib PR + status checks), jadi `CHANGELOG.md` dan `version` di root `package.json` tidak di-update otomatis.

Job Release memakai **Node 26** karena semantic-release 26 + `@semantic-release/*` 13–15 mensyaratkan Node `>= 26.13`. CI lain dan image aplikasi memakai **Node 22** (`engines.node >= 22.12.0`, syarat Vite 8 / Vitest 5).

---

## Deploy production

Workflow: `.github/workflows/deploy-production.yml`

1. **Approve** — job `Review deployments` / environment `production-gate`  
2. **Deploy** — self-hosted `[self-hosted, production]`  
3. Script: `scripts/deploy/deploy-production.sh`  
   - sync `FRONTEND_URL` / `CORS_ORIGIN` → `https://testsambilngopi.my.id`  
   - ensure `UPLOADS_DIR` + migrasi uploads dari container lama  
   - build app, recreate app only  
   - attach DB network alias `postgres` (hindari conflict container)  
   - health lokal + publik  
4. **Production Smoke** — job `Production Smoke` (ubuntu-latest, Node 22) otomatis setelah deploy sukses:  
   - `npm run audit:prod` (`npm audit --omit=dev --audit-level=critical`) → advisory runtime bersifat **blocking**  
   - `frontend/e2e/production-smoke-e2e.spec.js` ke production: `/health` (`status`, `environment=production`, `uptime`, `timestamp`), `/api/config/public` harus JSON, `/api/auth/me` tanpa token harus `401` JSON, halaman login, redirect `/dashboard` → `/login`  
   - Jika gagal: report diunggah sebagai artifact `production-smoke-report` dan notifikasi Telegram `smoke_failure` dikirim.  

### Secrets (environment `production`)

| Secret | Keterangan |
|--------|------------|
| `PROD_APP_PATH` | Path checkout di VPS (harus berisi `docker-compose.yml` + `.env`) |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Notifikasi (opsional) |

### Environments

| Name | Fungsi |
|------|--------|
| `production-gate` | Required reviewers → tombol Review deployments |
| `production` | Secrets deploy (tanpa double-approve) |

### Self-hosted runner (wajib)

Tanpa runner Idle, job deploy **queued** selamanya.

```bash
# di VPS (sekali / setelah runner hilang)
RUNNER_TOKEN=XXXX sudo -E bash scripts/ops/setup-github-runner.sh
```

Cek: GitHub → Settings → Actions → Runners → hijau Idle.

Label: `self-hosted`, `production`, `linux`.

#### Monitoring runner (`Runner Health`)

Workflow `.github/workflows/runner-health.yml` (schedule tiap 4 jam + `workflow_dispatch`):

- `Runner canary` dijadwalkan di `[self-hosted, production]` — hanya mulai kalau runner hidup (pickup normal: detik).
- `Watchdog` (ubuntu-latest) menunggu 180 detik lalu membaca status canary. Masih `queued` dan tidak ada run `Deploy Production` yang `in_progress` → job gagal, alert Telegram dikirim, lalu run dibatalkan supaya tidak ada canary menggantung di antrean.
- Runner yang sedang menjalankan deploy (satu job per runner) tidak dianggap outage.

```bash
# uji manual
gh workflow run runner-health.yml --ref main
gh run list --workflow=runner-health.yml --limit 3
```

Jika alert masuk: cek Settings → Actions → Runners, lalu di VPS jalankan `RUNNER_TOKEN=... sudo -E bash scripts/ops/setup-github-runner.sh`.

### Rollback cepat

Deploy harian mengikuti `main@HEAD`. Untuk kembali ke commit/tag lama, jalankan workflow dengan `use_main=false` dan `tag` = sha atau tag rilis (nilainya dipakai langsung sebagai `actions/checkout ref`):

```bash
gh workflow run deploy-production.yml --ref main \
  -f use_main=false -f tag=138ca10 -f notify_telegram=true
```

- `tag` menerima sha commit maupun tag rilis (mis. `v1.37.0`).
- Tambahkan `-f force_no_cache=true` bila layer cache Docker diduga menahan perubahan UI.
- Approve **Review deployments**, lalu verifikasi `https://testsambilngopi.my.id/health` → `{"status":"ok", ...}`.
- Tag rilis hanya informatif: commit `chore(deps)` tidak memotong versi semantic-release, jadi `main` bisa lebih baru dari tag terakhir.

### Antrean deploy & approval (concurrency)

Workflow memakai `concurrency: deploy-production` dengan `cancel-in-progress: false` → run **diserialkan**.

Run yang tertinggal di status `waiting` (menunggu gate) **menahan** run berikutnya: run baru tampak `pending` tanpa job dan `pending_deployments` mengembalikan `[]`. Job `deploy-production` di `Release` membatalkan run `waiting`/`pending` yang menggantung sebelum dispatch ulang; untuk manual:

```bash
gh run list --workflow=deploy-production.yml --json databaseId,status,headSha \
  --jq '.[] | select(.status=="waiting" or .status=="pending")'
gh run cancel <run-id>
```

Approve tanpa UI (dipakai saat otomasi):

```bash
gh api "repos/andri5/testingndrih/actions/runs/<run-id>/pending_deployments"   # ambil environment.id
gh api -X POST "repos/andri5/testingndrih/actions/runs/<run-id>/pending_deployments" \
  --input approve.json   # {"environment_ids":[<id>],"state":"approved","comment":"..."}
```

---

## Environment production (VPS `.env`)

```env
NODE_ENV=production
FRONTEND_URL=https://testsambilngopi.my.id
CORS_ORIGIN=https://testsambilngopi.my.id
DATABASE_URL=postgresql://...@postgres:5432/testingndrih
RUN_SEED=false
# Optional — separate HMAC secret for signed attachment URLs (fallback: JWT_SECRET)
# ATTACHMENT_SIGNING_SECRET=
# Signed attachment URL lifetime in seconds (default 86400 = 24h)
# ATTACHMENT_URL_TTL_SECONDS=86400
```

Reverse proxy saat ini: **Caddy** → `testsambilngopi.my.id` → `172.17.0.1:3000`. Alternatif nginx (termasuk blok maintenance + SSE live viewer): `deploy/nginx/testsambilngopi.conf.example`.

> **Caddyfile VPS dipakai bersama project `dompet-tenang`** (`dompettenang-caddy-1`, file `/etc/caddy/Caddyfile`). Deploy project itu menulis ulang Caddyfile dari template-nya sendiri sehingga blok `testsambilngopi.my.id` bisa hilang → Caddy tidak punya sertifikat untuk domain kita → handshake TLS gagal (`tlsv1 alert internal error`) dan health check publik di deploy ikut gagal. `scripts/deploy/ensure-caddy-site.sh` (dipanggil otomatis oleh `deploy-production.sh` sebelum reload Caddy) menambal blok itu kembali secara idempoten: backup → append → `caddy validate` → restore bila gagal → `caddy reload`. Karena `/etc/caddy/Caddyfile` di-mount **read-only** ke container, script menulis ke sisi host dari bind mount (path dideteksi via `docker inspect`, bisa di-override dengan `CADDY_HOSTFILE`); bila user runner tidak punya akses tulis, script memakai `sudo -n` dan bila itu pun tidak tersedia ia hanya memberi `WARN` + perintah manual (tidak menggagalkan deploy). Jalankan manual di VPS bila perlu: `bash scripts/deploy/ensure-caddy-site.sh`.

Karena deploy `dompet-tenang` bisa kapan saja menimpa file itu lagi, blok tersebut dijaga oleh **dua lapis**:

1. **Timer systemd di VPS (guard utama)** — pasang sekali di VPS sebagai root (uninstall: tambahkan `--uninstall`). Jalankan dari checkout yang stabil di VPS, misalnya workspace runner (`/home/ubuntu/actions-runner/_work/testingndrih/testingndrih`, selalu di-sync ke `main` oleh CI) atau clone sendiri lewat `CADDY_GUARD_DIR`:

   ```bash
   sudo bash scripts/ops/setup-caddy-guard.sh                    # pakai checkout tempat script ini berada
   sudo CADDY_GUARD_DIR=/path/ke/checkout bash /path/ke/checkout/scripts/ops/setup-caddy-guard.sh
   ```

   Script memasang `caddy-guard.service` + `caddy-guard.timer` (`OnUnitActiveSec=300s`, override dengan `CADDY_GUARD_INTERVAL`) yang menjalankan `ensure-caddy-site.sh` tiap 5 menit, lalu langsung menjalankannya sekali dan menampilkan `journalctl -u caddy-guard.service`. Ini guard yang andal karena cron GitHub tidak tepat waktu: cron `*/15` di repo ini nyatanya baru jalan tiap 4–8 jam.
2. **Workflow `Caddy Guard` (cadangan + notifikasi)** — `.github/workflows/caddy-guard.yml`, cron `*/10 * * * *` di runner self-hosted, juga bisa dipicu manual (`gh workflow run caddy-guard.yml`). Menjalankan script yang sama, memverifikasi `/health` publik sampai 6×10 detik, lalu job `notify` (environment `production`, satu-satunya tempat secret `TELEGRAM_BOT_TOKEN`/`TELEGRAM_CHAT_ID` ada) mengirim alert Telegram hanya bila blok ternyata hilang lalu dipulihkan, atau bila health masih gagal setelah perbaikan.

### Rotasi password admin

```bash
# lokal — dari backend/ dengan .env yang DATABASE_URL-nya menunjuk DB target
cd backend
NEW_ADMIN_PASSWORD='PasswordBaru#123' npm run db:rotate-admin-password

# production — di dalam container app (WORKDIR /app/backend)
docker exec -it -e NEW_ADMIN_PASSWORD='PasswordBaru#123' testingndrih-app npm run db:rotate-admin-password
```

- User target: `ADMIN_EMAIL` → fallback `SEED_EMAIL` → default `admin@testingndrih.local`
- Password minimal 12 karakter: huruf besar, huruf kecil, angka, karakter spesial
- Hanya hash password user tersebut yang di-update; data lain tidak berubah

---

## Local vs production

| | Local | Production |
|--|--------|------------|
| URL | http://localhost:3001 | https://testsambilngopi.my.id |
| API | http://localhost:5001 | same origin `/api` |
| UI | Vite HMR | Docker image (rebuild) |
| DB | docker `:5434` | container `testingndrih-db` |

Setelah deploy UI: hard refresh (`Ctrl+Shift+R`).

---

## Backup & restore

**Yang di-backup:** database PostgreSQL (`pg_dump -Fc`) + folder uploads (screenshot bug, attachment case/step) → `backups/<timestamp>/` berisi `db.dump`, `uploads/`, `manifest.json`.

### Otomatis (production)

Workflow **Backup Production** (`.github/workflows/backup-production.yml`) berjalan harian **01:00 WIB** di self-hosted runner VPS:

- backup lokal ke `${PROD_APP_PATH}/backups` (retensi 14 hari, `BACKUP_KEEP_DAYS=14`);
- job wajib memakai `environment: production` (sama seperti Deploy Production) karena `PROD_APP_PATH` adalah **environment secret** — tanpa itu nilainya kosong, `BACKUP_DIR` jadi `/backups`, dan job gagal `EACCES: permission denied, mkdir '/backups/...'` (sudah ada step *Validate backup paths* untuk gagal cepat dengan pesan jelas);
- folder backup diunggah sebagai artifact GitHub `prod-backup-<timestamp>` (retensi 14 hari) → cadangan **offsite**;
- run manual: Actions → **Backup Production** → Run workflow.

### Manual (lokal / VPS)

```bash
npm run backup
# atau dengan lokasi & retensi khusus:
BACKUP_DIR=/opt/testingndrih/backups BACKUP_KEEP_DAYS=14 node scripts/ops/backup.js
```

`docker-compose.yml` mem-mount `${UPLOADS_DIR:-./backend/uploads}` ke `/app/backend/uploads`, dan `deploy-production.sh` otomatis men-set `UPLOADS_DIR=${APP_PATH}/uploads` di `.env` VPS lalu memigrasikan file dari container lama. Jadi uploads tidak lagi hilang saat container di-recreate.

### Restore (menimpa data — hati-hati)

1. (Disarankan) aktifkan maintenance agar tidak ada write: `sudo bash scripts/deploy/maintenance-mode.sh on`.
2. Restore dari folder backup:
   ```bash
   node scripts/ops/restore.js --dir backups/<timestamp> --yes
   # DB saja: --skip-uploads   |   uploads saja: --skip-db
   ```
3. Verifikasi: `curl -fsS https://testsambilngopi.my.id/health`, login, spot-check case/bug dan buka lampiran gambar.
4. Matikan maintenance: `sudo bash scripts/deploy/maintenance-mode.sh off`.

### Uji restore (aman, ke database terpisah)

```bash
docker exec testingndrih-db psql -U testingndrih_user -d testingndrih -c "create database testingndrih_restore_test"
node scripts/ops/restore.js --dir backups/<timestamp> --db testingndrih_restore_test --skip-uploads --yes
docker exec testingndrih-db psql -U testingndrih_user -d testingndrih_restore_test -c "select count(*) from users;"
docker exec testingndrih-db psql -U testingndrih_user -d testingndrih -c "drop database testingndrih_restore_test"
```

---

## Troubleshooting singkat

| Gejala | Perbaikan |
|--------|-----------|
| Deploy queued, no job | Nyalakan self-hosted runner; alert `Runner Health` masuk Telegram bila canary tetap `queued` > 180 detik |
| Review deployments tidak muncul | Cek environment `production-gate` + required reviewers |
| App 502 / P1001 postgres | `docker network connect --alias postgres <app_net> testingndrih-db` lalu restart app |
| UI masih lama | Rebuild `--no-cache` / `force_no_cache=true`; pastikan `PROD_APP_PATH` = checkout git terbaru |
| Health publik gagal | Cek Caddy + `curl -sk https://testsambilngopi.my.id/health`. Bila TLS gagal (`tlsv1 alert internal error`, HTTP :80 tetap 308 `Server: Caddy`) → blok domain hilang dari Caddyfile bersama: `bash scripts/deploy/ensure-caddy-site.sh` lalu `curl -fsS https://testsambilngopi.my.id/health` |
| Deploy `pending`, tanpa job, `pending_deployments` kosong | Ada run `waiting` lama yang menahan `concurrency: deploy-production` → `gh run cancel <run-id>` (Release juga membatalkan otomatis sebelum dispatch baru) |
| Rollback ke commit/tag sebelumnya | `gh workflow run deploy-production.yml --ref main -f use_main=false -f tag=<sha\|tag>` lalu approve gate |
| Uploads hilang setelah deploy | Pastikan `UPLOADS_DIR` ada di `.env` VPS & container mount `/app/backend/uploads` (deploy script menambahkannya otomatis; cek `docker inspect testingndrih-app`) |
| Gambar attachment 403 / “Attachment link expired” | URL attachment ditandatangani (HMAC) dan berlaku 24 jam — reload halaman untuk dapat URL baru. Ubah masa berlaku via `ATTACHMENT_URL_TTL_SECONDS`; pastikan `JWT_SECRET`/`ATTACHMENT_SIGNING_SECRET` sama di semua replika |
