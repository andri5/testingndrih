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

Job Release memakai Node 22 karena semantic-release 25 mensyaratkan Node `^22.14` atau `>=24.10`. Image aplikasi dan CI tetap Node 20.

---

## Deploy production

Workflow: `.github/workflows/deploy-production.yml`

1. **Approve** — job `Review deployments` / environment `production-gate`  
2. **Deploy** — self-hosted `[self-hosted, production]`  
3. Script: `scripts/deploy/deploy-production.sh`  
   - sync `FRONTEND_URL` / `CORS_ORIGIN` → `https://testsambilngopi.my.id`  
   - build app, recreate app only  
   - attach DB network alias `postgres` (hindari conflict container)  
   - health lokal + publik  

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

---

## Environment production (VPS `.env`)

```env
NODE_ENV=production
FRONTEND_URL=https://testsambilngopi.my.id
CORS_ORIGIN=https://testsambilngopi.my.id
DATABASE_URL=postgresql://...@postgres:5432/testingndrih
RUN_SEED=false
```

Reverse proxy saat ini: **Caddy** → `testsambilngopi.my.id` → `172.17.0.1:3000`.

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

## Troubleshooting singkat

| Gejala | Perbaikan |
|--------|-----------|
| Deploy queued, no job | Nyalakan self-hosted runner |
| Review deployments tidak muncul | Cek environment `production-gate` + required reviewers |
| App 502 / P1001 postgres | `docker network connect --alias postgres <app_net> testingndrih-db` lalu restart app |
| UI masih lama | Rebuild `--no-cache` / `force_no_cache=true`; pastikan `PROD_APP_PATH` = checkout git terbaru |
| Health publik gagal | Cek Caddy + `curl -sk https://testsambilngopi.my.id/health` |
