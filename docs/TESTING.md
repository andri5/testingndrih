# Testing Strategy & Guide

**Last Updated:** December 17, 2026  
**Test Stack:** Jest (backend), Vitest (frontend unit), Playwright (E2E)  
**Coverage Target:** 80% statements, 80% functions, 80% lines, 75% branches

---

## Quick Start

```bash
# Semua test (monorepo)
npm test

# Backend saja (dev — tanpa coverage gate)
cd backend && npm test

# Backend dengan coverage report
cd backend && npm run test:coverage

# Frontend unit
cd frontend && npm test

# Health check (backend + frontend + DB)
npm run health-check

# E2E (frontend dev server di port 3001)
cd frontend && npx playwright install chromium   # sekali saja
cd frontend && npm run dev                       # Terminal 1 → http://localhost:3001
cd frontend && npx playwright test e2e/platform-features-e2e.spec.js --project=chromium

# E2E full suite (butuh backend + frontend)
cd backend && npm run dev    # Terminal 1
cd frontend && npm run dev   # Terminal 2
cd frontend && npm run e2e   # Terminal 3

# Production smoke (read-only; otomatis juga jalan sebagai job "Production Smoke"
# setelah Deploy Production sukses)
cd frontend && PLAYWRIGHT_BASE_URL=https://testsambilngopi.my.id \
  npx playwright test e2e/production-smoke-e2e.spec.js --project=chromium
```

---

## CI gates (`.github/workflows/ci.yml`)

| Job | Adds | Blocks merge/deploy? |
|-----|------|----------------------|
| Backend Tests | Jest unit suite (49 suites / 466 tests) + backend ESLint | Ya |
| Security Tests | PostgreSQL service + backend + `npm run test:security` (149 API security tests, OWASP) | Ya (blocking) |
| Frontend Lint | ESLint `src` | Ya |
| Frontend Unit Tests | Vitest (`npm test --workspace=frontend`, 51 tests + coverage — termasuk `issueBoard.test.js`, `IssueBoard.test.jsx`, `caseBoard.test.js`, `ScenarioBoard.test.jsx`) | Ya |
| Platform E2E | Playwright chromium (`e2e/platform-features-e2e.spec.js`, mocked API) | Ya |
| Docker Build | Full Docker image build (same Dockerfile as deploy) | Ya |
| Dependency Audit | `npm run audit:prod` = `npm audit --omit=dev --audit-level=high` | Ya (high & critical) |

Catatan:
- `test:security` **blocking** sejak Des 2026: 149/149 lulus (dari 36 gagal). Job ini menyiapkan Postgres + migrate + seed + backend otomatis. Yang dimodernisasi: respons envelope `{ scenario: {...} }` di test, validasi tipe/panjang/NUL di `scenarioService` (400), error domain dipetakan ke 404/403 (bukan 500), endpoint `/health` di root API, dan assertion XSS memakai kontrak JSON (bukan escaping server-side).
- `react-router-dom` sudah di-upgrade ke v7 (Des 2026) — high `react-router` hilang; gate `npm audit --omit=dev` sekarang **blocking untuk high & critical**. `exceljs` → `uuid` (CVE-2026-41907) diatasi lewat `overrides.uuid = ^11.1.1` di root `package.json` (exceljs hanya memakai `v4`, kompatibel) — **`npm audit --omit=dev` = 0 vulnerabilities**; sisa temuan hanya dev-only (rantai npm CLI via semantic-release).
- Toolchain frontend: Vite 8 (rolldown) + Vitest 5 + jsdom 31, butuh **Node ≥ 22.12** (lihat `engines` di root `package.json`; CI/Docker memakai Node 22).
- Dev/release tooling (P4, Des 2026): `semantic-release` 25→26 + plugin `@semantic-release/*` (commit-analyzer 14, github 13, release-notes-generator 15) → job Release pindah ke **Node 26**; `@commitlint/cli` & `@commitlint/config-conventional` 18→21. Sisa ±18 temuan `npm audit` semuanya **dev-only di dalam paket `npm@12`** bawaan `@semantic-release/npm` (tar, promzard, init-package-json, `@npmcli/*`, glob, minimatch, libnpm*, sigstore/tuf) — belum ada patch upstream dan tidak pernah dieksekusi saat runtime (plugin npm tidak dipakai di `.releaserc.json`). Alert Dependabot-nya di-dismiss sebagai dev-only; tinjau ulang saat npm merilis patch.

**Nightly Real-Backend E2E** — `.github/workflows/nightly-e2e.yml` (harian 02:00 WIB + manual):
- Postgres service + migrate + seed (`admin@testingndrih.local`) + backend `:5001` + Vite dev proxy.
- Menjalankan `e2e/real-backend-e2e.spec.js` (`E2E_REAL_BACKEND=1`): login, buat bug dengan case picker + screenshot, lalu verifikasi URL attachment bertanda tangan (signed 200, unsigned/tampered 403).

---

## Backend Unit Tests

### Status Stabilisasi (Phase 1 — Juni 2026)

| Metric | Nilai |
|--------|-------|
| Tests passing | 349/349 (100%) |
| ParallelExecutionService | 18/18 ✅ |
| BrowserMatrixService | 22/22 ✅ |
| AuthController | 19/19 ✅ |
| ScenarioService | 24/24 ✅ |

### Suite Baru (Platform Features)

| Service | File Test | Cakupan |
|---------|-----------|---------|
| API Testing | `apiTestService.test.js` | Request builder, assertions |
| Issue Tracker | `issueService.test.js` | Auto-create dari execution gagal, filter board + counts, move/drag posisi, assignee & label |
| Notifications | `notificationService.test.js` | Email & webhook |
| API Tokens | `apiTokenService.test.js` | CI/CD token auth |
| Variable Substitution | `variableSubstitution.test.js` | `{{var}}` di steps & API |
| Environments | `environmentService.test.js` | CRUD, variables, resolved values |
| Visual Regression | `visualRegressionService.test.js` | Baseline capture & diff |
| Scheduler | `schedulerService.test.js` | Cron runs + failure notifications |

```bash
cd backend
npm test -- --testPathPattern=apiTestService
npm test -- --testPathPattern=issueService
npm test -- --testPathPattern=notificationService
npm test -- --testPathPattern=variableSubstitution
```

### Konfigurasi

- `backend/jest.config.js` — coverage thresholds, ESM transform
- `backend/jest-setup.js` — Prisma mock, env test

---

## Integration Tests

Lokasi: `backend/tests/integration/`

| File | Workflow |
|------|----------|
| `auth.integration.test.js` | Register → login |
| `scenario.integration.test.js` | Scenario CRUD |
| `execution.integration.test.js` | Execute scenario |
| `parallel.integration.test.js` | Parallel batch |
| `scheduler.integration.test.js` | Scheduled runs |
| `workflow.integration.test.js` | End-to-end workflow |

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd backend && npm test -- --testPathPattern=integration
```

---

## Security & Database Tests

Lihat juga **[SECURITY_TESTING.md](./SECURITY_TESTING.md)** untuk panduan pentest lengkap.

```bash
# Backend harus berjalan di :5001 (lihat SECURITY_TESTING.md)
npm run test:security
```

```
backend/tests/security/
├── sql-injection.security.test.js
├── xss.security.test.js
├── csrf-auth.security.test.js
├── authorization.security.test.js
├── input-validation.security.test.js
└── owasp.security.test.js

backend/tests/database/
├── database-integrity.test.js
├── database-transactions.test.js
└── database-performance.test.js
```

---

## Frontend E2E (Playwright)

Lokasi: `frontend/e2e/`. Di CI hanya `platform-features-e2e.spec.js` yang jalan; smoke produksi dijalankan manual.

| Spec | Area | Used by |
|------|------|---------|
| `platform-features-e2e.spec.js` | Platform features (mocked API) | CI (`ci.yml`) |
| `production-smoke-e2e.spec.js` | Live production smoke | Manual (tidak terjadwal) |
| `helpers/productionProbe.js` | Shared probe helpers | prod smoke |

Konfigurasi: `frontend/playwright.config.js` (baseURL: `http://localhost:3001`)

**Platform E2E** memakai mocked API — tidak butuh backend berjalan.

---

## Visual Regression Testing

Fitur visual regression menggunakan `pixelmatch` + `pngjs` di backend.

| Komponen | Lokasi |
|----------|--------|
| Service | `backend/src/services/visualRegressionService.js` |
| Diff util | `backend/src/utils/imageDiff.js` |
| API | `/api/visual-regression` |
| UI | `frontend/src/pages/VisualRegressionPage.jsx` |
| Baseline storage | `backend/uploads/visual/` |

**Manual test flow:**
1. Jalankan scenario dengan step `SCREENSHOT` atau hook visual regression
2. Buka `/visual-regression` — review baseline & comparison
3. Approve/reject perbedaan visual

---

## Environment Variables Testing

Substitusi `{{variable}}` di test steps dan API requests.

```bash
cd backend
npm test -- --testPathPattern=variableSubstitution
```

**Manual:** Buat environment di `/environments`, pilih saat execute scenario.

---

## CI/CD Testing

Workflow dev aktif: `.github/workflows/ci.yml` (backend test + lint pada PR)

Contoh remote run: `docs/examples/ci-run-scenario.example.yml`

1. Generate API token di Admin → Integrations
2. Trigger `POST /api/ci/run` dengan token
3. Poll status execution

---

## TODO — Prioritas Berikutnya

### HIGH

- [x] Stabilkan backend unit tests (349/349 passing)
- [x] E2E untuk halaman baru — `frontend/e2e/platform-features-e2e.spec.js` (5/5 passing)
- [x] CI workflow dev — `.github/workflows/ci.yml`
- [x] API reference — `docs/API_ENDPOINTS.md`
- [ ] Naikkan coverage global ke 80%+ (`npm run test:coverage`)
- [ ] Component tests (React Testing Library) untuk `ScenarioRepositoryTable`

### MEDIUM
- [ ] Performance benchmark API (<500ms)
- [ ] Test notifikasi email/webhook end-to-end

### LOW

- [ ] Accessibility tests (axe)
- [ ] Visual regression E2E otomatis di CI

---

## Troubleshooting

```bash
# Cek backend hidup
curl http://localhost:5001/health
npm run health-check

# Verbose Jest
cd backend && npm test -- --verbose

# Playwright debug
cd frontend && npx playwright test --debug

# Playwright browser belum terinstall
cd frontend && npx playwright install chromium

# Halaman /api-testing blank di dev → restart Vite setelah update vite.config.js
# (proxy hanya untuk /api/..., bukan /api-testing)
```

**Dev port:** gunakan `http://localhost:3001` (Vite). Port 3000 biasanya Docker/build lama.

---

## Referensi

| File | Fungsi |
|------|--------|
| `backend/jest.config.js` | Konfigurasi Jest |
| `backend/jest-setup.js` | Setup & mock global |
| `frontend/playwright.config.js` | Konfigurasi E2E |
| `scripts/ops/health-check.js` | Health check semua service |
| `docs/SECURITY_TESTING.md` | Pentest & OWASP checklist |

**Status:** Backend 349/349 ✅ | Platform E2E 5/5 ✅ | CI workflow (backend + E2E) ✅ | Phase 2: naikkan coverage global.
