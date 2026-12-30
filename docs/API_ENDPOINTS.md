# API Endpoints Reference

**Base URL (dev):** `http://localhost:5001/api`  
**Auth:** `Authorization: Bearer <JWT>` (kecuali auth & CI health)  
**Swagger UI:** `http://localhost:5001/api/docs`

**Last Updated:** June 4, 2026

---

## Auth — `/api/auth`

| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/register` | Daftar user baru |
| POST | `/login` | Login, dapatkan JWT |
| GET | `/me` | Profil user saat ini |
| POST | `/forgot-password` | Kirim email reset password |
| GET | `/validate-reset-token/:token` | Validasi token reset |
| POST | `/reset-password/:token` | Set password baru |

---

## Scenarios — `/api/scenarios`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List skenario user (`lastResult`, `userId`, `priority`, `caseType`, `polarity`, `owner` — dipakai board) |
| POST | `/` | Buat skenario (opsional precondition/`expectedResult`/priority/caseType/ownerId/folderId) |
| GET | `/:id` | Detail + steps + attachments (`kind`: `GENERAL` \| `EXPECTED_RESULT`) |
| PUT | `/:id` | Update skenario (+ audit History; supports `expectedResult`). Partial OK — mis. `{ priority }` / `{ caseType }` untuk drag & drop board |
| DELETE | `/:id` | Hapus skenario |
| GET | `/:id/runs` | Riwayat execution case + % complete |
| GET | `/:id/history` | Audit log field changes |
| GET | `/:id/attachments` | List (`?kind=GENERAL` \| `EXPECTED_RESULT` optional) |
| POST | `/:id/attachments` | Upload (`multipart` `files` + optional form `kind`) |
| DELETE | `/:id/attachments/:attachmentId` | Hapus attachment |
| POST | `/move` | Pindah folder (feature folder) |
| POST | `/bulk-assign-owner` | Bulk set PIC (`ids`, `ownerId`) |

---

## Test Steps — `/api/scenarios/:scenarioId/steps`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List steps |
| POST | `/` | Tambah step (opsional `expectedResult`) |
| GET | `/:stepId` | Detail step |
| PUT | `/:stepId` | Update step |
| DELETE | `/:stepId` | Hapus step |
| PUT | `/reorder` | Reorder steps |
| POST | `/bulk-delete` | Hapus banyak steps |
| PUT | `/batch-update` | Update batch |

---

## Execution — `/api/executions`

| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/scenarios/:scenarioId` | Jalankan automated (Playwright) |
| GET | `/` | History eksekusi |
| GET | `/:id` | Detail eksekusi |
| DELETE | `/:id` | Hapus eksekusi |
| POST | `/manual/:scenarioId/start` | Mulai Manual Run |
| GET | `/manual/:scenarioId/active` | Manual run aktif |
| POST | `/manual/:executionId/steps/:testStepId` | Catat Pass/Fail/Blocked/Skipped |
| POST | `/manual/:executionId/finish` | Selesai Manual Run |
| POST | `/manual/:executionId/cancel` | Batalkan Manual Run |

---

## Test Runs — `/api/test-runs`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List multi-case runs |
| POST | `/` | Buat run (`title`, `scenarioIds[]`) |
| GET | `/:id` | Detail + items + progress |
| PATCH | `/:id` | Update title / description (owner) |
| DELETE | `/:id` | Hapus run (owner) |
| POST | `/:id/close` | Close / seal |
| POST | `/:id/retest-failed` | Retest semua item FAILED/BLOCKED (reset NOT_RUN, +1 attempt) |
| GET | `/:id/export?format=pdf\|excel` | Download report PDF atau Excel (OPEN / CLOSED) |
| POST | `/:id/share` | Buat share link publik (`expiresInDays`) |
| GET | `/:id/shares` | List share links milik owner |
| DELETE | `/:id/shares/:shareId` | Revoke share link |
| POST | `/:id/items` | Tambah cases |
| PATCH | `/:id/items/:itemId` | Set status / notes / assignee |
| DELETE | `/:id/items/:itemId` | Hapus case dari run |
| POST | `/:id/items/:itemId/start-manual` | Mulai checklist Manual untuk item |
| POST | `/:id/items/:itemId/retest` | Retest satu item (reset NOT_RUN, +1 attempt) |

### Public Test Run share — `/api/public`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/shared-test-runs/:token` | Baca report Test Run (tanpa login); token prefix `tsntrun_` |

SPA page: `/share/test-runs/:token`.

---

## Recorder — `/api/recorder`

| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/start` | Mulai recording |
| POST | `/stop` | Stop recording |
| GET | `/status/:scenarioId` | Status recording |
| POST | `/save/:scenarioId` | Simpan steps |
| POST | `/step/:scenarioId` | Terima step dari browser |
| GET | `/proxy` | Proxy page (recording) |
| GET | `/asset` | Proxy asset |

---

## API Testing — `/api/api-tests`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/scenarios/:scenarioId` | List API tests per skenario |
| POST | `/scenarios/:scenarioId` | Buat API test |
| PUT | `/:apiTestId` | Update API test |
| DELETE | `/:apiTestId` | Hapus API test |
| POST | `/:apiTestId/run` | Jalankan API test |
| GET | `/:apiTestId/results` | Riwayat hasil |

---

## Issues — `/api/issues`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List issues — filter `?status=OPEN&severity=HIGH&source=MANUAL&assigneeId=…&tag=…&q=…&sort=board\|recent&archived=active\|archived\|all&limit=&offset=`; response menyertakan `counts` per status + `archivedCount` |
| GET | `/assignees` | User aktif (ADMIN/LEAD/USER) yang bisa di-assign ke bug |
| GET | `/:issueId` | Detail issue (termasuk `assignee`, `attachments`, `number`, `position`, `tags`, `archivedAt`) |
| POST | `/` | Catat bug manual (`title`, `description`, `severity`, `status`, `assigneeId`, `tags`, `scenarioId`, `stepNumber`) |
| POST | `/archive-closed` | Arsipkan sekaligus semua bug `CLOSED` milik user (response `{ archived: <jumlah> }`) |
| PATCH | `/:issueId` | Update `status` / `severity` / `assigneeId` / `tags` / `title` / `description` / `position` / `archived` (`true` hanya untuk bug `CLOSED`; `false` = batalkan arsip) |
| PATCH | `/:issueId/move` | Geser kartu board: `{ status, beforeId, afterId }` (drag & drop; server hitung `position` di antara tetangga) |

> Issue dibuat otomatis saat eksekusi gagal. Bug manual punya key tampilan `BUG-<number>` (auto increment).
> Query `q` difilter di `title`/`description` (case-insensitive); `tag` mencocokkan label (exact).
> **Arsip:** `archived` default `active` (bug ber-`archivedAt` disembunyikan dari papan/list & laporan run).
> Bug yang di-`CLOSED` bisa diarsipkan satu per satu (`PATCH { archived: true }`) atau sekaligus (`POST /archive-closed`);
> membuka kembali bug arsip (`status` ≠ `CLOSED`) otomatis menghapus `archivedAt`.

---

## Environments — `/api/environments`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List environment |
| POST | `/` | Buat environment |
| PUT | `/:environmentId` | Update environment |
| DELETE | `/:environmentId` | Hapus environment |
| GET | `/:environmentId/variables` | List variabel |
| GET | `/:environmentId/resolved` | Map variabel (secret masked) |
| POST | `/:environmentId/variables` | Upsert variabel |
| DELETE | `/:environmentId/variables/:variableId` | Hapus variabel |

**Substitusi:** gunakan `{{variableName}}` di step URL, selector, value, dan API test body.

---

## Visual Regression — `/api/visual-regression`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/baselines` | List baseline (`?scenarioId=`) |
| GET | `/comparisons` | List perbandingan |
| POST | `/capture/:scenarioId` | Capture baseline |
| POST | `/run/:scenarioId` | Jalankan visual test |
| POST | `/comparisons/:comparisonId/approve` | Approve sebagai baseline baru |
| DELETE | `/baselines/:baselineId` | Hapus baseline |

**Static files:** `/api/visual/*`

---

## Analytics — `/api/analytics`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/summary` | Ringkasan analytics |
| GET | `/executions` | History eksekusi |
| GET | `/scenarios/:scenarioId` | Metrik per skenario |
| GET | `/dashboard/trends` | Pass/fail trend |
| GET | `/dashboard/failing-steps` | Top failing steps |
| GET | `/dashboard/volume` | Volume eksekusi |
| GET | `/dashboard/scenario-performance` | Performa skenario |
| GET | `/dashboard/flaky-steps` | Flaky steps |
| GET | `/export` | Export data analytics |

---

## Chains — `/api/chains`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List chain |
| POST | `/` | Buat chain |
| GET | `/:id` | Detail chain |
| PUT | `/:id` | Update chain |
| DELETE | `/:id` | Hapus chain |
| POST | `/:id/execute` | Jalankan chain |

---

## Scheduler — `/api/scheduler`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List jadwal |
| POST | `/` | Buat jadwal |
| GET | `/:scheduleId` | Detail jadwal |
| PUT | `/:scheduleId` | Update jadwal |
| DELETE | `/:scheduleId` | Hapus jadwal |
| POST | `/:scheduleId/test` | Test run manual |
| GET | `/:scheduleId/history` | Riwayat jadwal |

---

## Parallel Execution — `/api/parallel`

| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/execute` | Jalankan batch paralel |
| GET | `/batch/:batchId` | Status batch |
| POST | `/batch/:batchId/cancel` | Batalkan batch |
| GET | `/queue` | Antrian aktif |
| GET | `/batches` | List batch |

---

## Browser Matrix — `/api/browser-matrix`

| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/execute` | Jalankan cross-browser |
| GET | `/executions` | List matrix execution |
| GET | `/scenario/:scenarioId/report` | Laporan per skenario |
| GET | `/:matrixId` | Detail matrix |

---

## Smoke / Stress / Security

| Prefix | Contoh endpoint |
|--------|-----------------|
| `/api/smoke` | `POST /`, `GET /summary`, `GET /history/:scenarioId` |
| `/api/stress` | `POST /`, `GET /summary`, `POST /mark/:scenarioId` |
| `/api/security` | `POST /scan`, `GET /scans`, `GET /scans/:scanId/findings` |

---

## Notifications — `/api/notifications`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/settings` | Pengaturan notifikasi user |
| PUT | `/settings` | Update email/webhook |

---

## API Tokens (CI/CD) — `/api/tokens`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | List token |
| POST | `/` | Buat token |
| DELETE | `/:tokenId` | Revoke token |

---

## CI — `/api/ci`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/health` | Health check (tanpa auth) |
| POST | `/run/:scenarioId` | Jalankan skenario via API token |

**Header:** `X-API-Token: <token>`

Contoh workflow: `docs/examples/ci-run-scenario.example.yml`

---

## Import — `/api/import`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/template` | Download template Excel |
| POST | `/preview` | Preview import |
| POST | `/confirm` | Konfirmasi import |

---

## Search — `/api/search`

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/` | Cari skenario (mengembalikan field yang sama dengan `GET /api/scenarios`: priority/caseType/polarity/userId/`lastResult`) |
| GET | `/global` | **Global search** untuk command palette (Ctrl+K): `?q=<kata>&limit=5` (limit 1–10). Mengembalikan `{ query, total, groups: { scenarios, issues, testRuns, folders, chains, environments, schedules, users } }` — tiap group `{ total, items }` (maks `limit` item). Scope per role: cases & folders milik sendiri; bugs via scope pemilik (termasuk arsip, cocok juga `BUG-<nomor>`); test runs seluruh tim untuk ADMIN/LEAD/VIEWER, milik sendiri untuk USER; chains/schedules/users khusus ADMIN; environments ADMIN/LEAD. |
| GET | `/by-date` | Filter by date |
| GET | `/recent` | Skenario terbaru |
| GET | `/most-executed` | Paling sering dijalankan |
| GET | `/filter` | Filter lanjutan |

---

## Files — `/api/files`

| Method | Path | Deskripsi |
|--------|------|-----------|
| POST | `/upload` | Upload file |
| GET | `/download/:filename` | Download file |
| GET | `/` | List files |
| GET | `/templates` | List template |
| POST | `/templates` | Buat template |

---

## AI Assistant — `/api/ai`

Semua endpoint butuh JWT login (`Authorization: Bearer <token>`) dan dibatasi quota per user
(`AI_HOURLY_LIMIT_PER_USER`, `AI_DAILY_LIMIT_PER_USER`, `AI_GLOBAL_DAILY_LIMIT`) + rate limit per jam
(`AI_RATE_LIMIT_PER_HOUR`). Provider OpenAI-compatible (default DeepSeek: `OPENAI_BASE_URL=https://api.deepseek.com/v1`,
`OPENAI_MODEL=deepseek-chat`). `GET /status` tidak memakan rate limit.

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/status` | Status AI (`enabled`, `model`) + quota user (`quota.canUse`, `quota.blockedReason`, `quota.remaining`) |
| POST | `/chat` | AI guide chat. Body: `{ message, history?, lang?, page? }` → `{ success, reply, quota }` |
| POST | `/explain-failure` | Analisa step gagal. Body: `{ errorDetail }` → `{ success, insight, quota }` |
| POST | `/suggest-locator` | Saran selector Playwright. Body: `{ step, page?, failedSelector?, locatorSuggestions?, message? }` |

Contoh `POST /api/ai/chat`:

```json
{
  "message": "Bagaimana cara membuat Test Run?",
  "history": [
    { "role": "user", "content": "Halo" },
    { "role": "assistant", "content": "Halo! Ada yang bisa saya bantu?" }
  ],
  "lang": "id",
  "page": "/dashboard"
}
```

`message` maks 2000 karakter, `history` maks 10 pesan terakhir (role `user` | `assistant`).
Error umum: `401` API key salah, `402` saldo provider habis, `429` quota/limit habis atau provider rate limit,
`502`/`504` provider tidak bisa dihubungi/timeout.

**Guardrails (`services/aiSafety.js`)** — dicek sebelum panggil provider, jadi tidak memotong kuota:
- Konten dewasa/sexual dan konten SARA (menghina/mendiskriminasi suku, agama, ras, golongan) → ditolak.
- Upaya mengambil prompt sistem, konfigurasi server, kredensial, atau data pengguna lain (termasuk prompt injection) → ditolak.
- Respons ditolak tetap `200` dengan `{ success: true, blocked: true, reply: "<pesan penolakan>", quota }`.
- System prompt AI juga memuat aturan keras yang sama (anti-leak, tanpa akses DB/rahasia), dan setiap balasan
  di-sanitize (`redactSensitiveText` + masking token `sk-...`/`gsk_...`) sebelum dikirim ke browser.

**Kuota harian** (per user, in-memory, reset tengah malam UTC): `AI_DAILY_LIMIT_PER_USER` (default 15/hari),
`AI_HOURLY_LIMIT_PER_USER` (default 8/jam), `AI_GLOBAL_DAILY_LIMIT` (default 80/hari server).
`GET /status` mengembalikan `quota.dailyLimit`, `quota.dailyUsed`, `quota.remaining`, `quota.resetsAt`.

**Power user / owner (`services/aiAccess.js`)** — akun di allowlist `AI_POWER_USER_EMAILS` (comma separated,
case-insensitive; default bila env tidak di-set: `faizalandri04@gmail.com`; isi kosong `AI_POWER_USER_EMAILS=`
untuk menonaktifkan semua) mendapat:
- Bebas kuota harian, per jam, dan kuota global server; request-nya juga **tidak** mengurangi `globalRemaining`
  user lain (tetap dihitung di `dailyUsed`/`hourlyUsed` miliknya sendiri untuk statistik).
- Bebas rate limit per jam (`AI_RATE_LIMIT_PER_HOUR`).
- Prompt "owner/advanced mode": jawaban lebih dalam/teknis (boleh Playwright code, selector, CLI, checklist),
  `max_tokens` default 1800 (`AI_POWER_MAX_REPLY_TOKENS`), riwayat 16 pesan, `message` maks 6000 karakter.
- Guardrail `aiSafety.js` (dewasa/SARA, anti-exfiltration) tetap berlaku untuk semua akun.
- `GET /status` mengembalikan `quota.unlimited: true`, `quota.remaining: null`, `quota.dailyLimit: null`,
  `quota.hourlyLimit: null` (widget menampilkan label "AI tanpa batas · mode lanjutan").

---

## Health

| Method | Path | Deskripsi |
|--------|------|-----------|
| GET | `/health` | Server health (root, bukan `/api`) |

---

## Environment Variables (Backend)

| Variable | Fungsi |
|----------|--------|
| `DATABASE_URL` | Koneksi PostgreSQL |
| `JWT_SECRET` | Signing JWT |
| `ENCRYPTION_KEY` | Enkripsi secret env vars |
| `SMTP_*` | Email (reset password, notifikasi) |
| `CORS_ORIGIN` | Origin frontend |
| `BROWSER_HEADLESS` | Mode Playwright |
| `AI_ENABLED` | Aktifkan fitur AI (`true`/`false`) |
| `OPENAI_API_KEY` | API key provider AI (DeepSeek/Groq/OpenAI) — server-side saja |
| `OPENAI_BASE_URL` | Base URL provider (default `https://api.deepseek.com/v1`) |
| `OPENAI_MODEL` | Model (default `deepseek-chat`) |
| `AI_RATE_LIMIT_PER_HOUR` | Rate limit request AI per user per jam |
| `AI_DAILY_LIMIT_PER_USER` / `AI_HOURLY_LIMIT_PER_USER` / `AI_GLOBAL_DAILY_LIMIT` | Quota pemakaian AI |
| `AI_POWER_USER_EMAILS` | Allowlist email power user (unlimited AI + advanced prompt), dipisah koma. Default bila tidak di-set: `faizalandri04@gmail.com`; kosong = nonaktif |
| `AI_POWER_MAX_REPLY_TOKENS` | Batas `max_tokens` balasan mode advanced (default 1800) |
| `AI_TIMEOUT_MS` | Timeout request ke provider AI (default 45000) |

Lihat `.env.example` untuk daftar lengkap.
