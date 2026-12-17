# Manual QA & Testiny-style case management

Last updated: November 2026

This guide covers **Fase A–C** features for day-to-day QA: test case details, Manual Run, attachments/runs/history tabs, and multi-case **Test Runs**.

---

## Concepts

| Term | In this app | Notes |
|------|-------------|--------|
| Feature | **Folder** in Test Repository | 1 folder = 1 fitur (module) |
| Test case | **Scenario** | 1 case = 1 flow; lives in a feature folder |
| Manual checklist | **Manual Run** | Pass/Fail/Blocked/Skipped per step, no Playwright |
| Automated run | Mode **Automated (Playwright)** | Record + cloud/local agent playback |
| Multi-case cycle | **Test Run** | Many cases in one sealed run |
| Bug | **Issues** | Auto from fail, or create from Manual Failed/Blocked |

---

## Organize by project → modul → fitur

Folders are nested (`ScenarioFolder`). **Root folders = Projects** (lightweight — no separate Project table).

Recommended structure:

```
📁 eRispro          ← Project (sidebar: New / filter Project)
  📁 Auth & Access  ← Modul
    📁 Login        ← Fitur (taruh case di sini)
  📁 Disbursement
📁 Aksaya
  …
```

1. **Cases** → sidebar **Projects** → **New** (buat project, e.g. `eRispro`)
2. Pilih project di dropdown → **Modul** / ⋯ → New modul → New fitur
3. Select folder fitur → **New case** (case masuk folder aktif)
4. Atau **Pindah** / chip folder / drag **⋮⋮** ke folder fitur
5. **Reorder** di dalam folder (bukan “All cases”): drag **⋮⋮** ke baris lain
6. **Click** case → panel kanan (Details / Attachments / Runs / History)

Filter **Project** di sidebar membatasi tree + daftar case ke project itu. **All projects** menampilkan semua root.

### Bulk import Excel

**Cases → Create → Import Excel** (Ctrl+Click unduh template).

Template columns (current):

| Column | Notes |
|--------|--------|
| Folder Path | Hierarki **Project / Modul / Fitur** (dipisah `/` atau `>`); tiap level dibuat otomatis jika belum ada (maks 5 level). Kosong → folder aktif di UI (atau No folder) |
| Case Name | 1 case = 1 flow (isi di baris pertama case) |
| Description / Base URL / Precondition | Case meta. **Base URL opsional** (sama seperti form New case) |
| Case Expected Result | Expected hasil case |
| Priority | LOW / MEDIUM / HIGH / CRITICAL |
| Case Type | Functional / Regression / Smoke / Other |
| Polarity | POSITIVE (Positif / happy path) / NEGATIVE (Negatif / error path) |
| Tags | Pisahkan dengan koma, maks 20 (otomatis lowercase) |
| Step # / Step Type / Step Description | Steps (Step # tidak boleh dobel dalam 1 case) |
| Step Expected Result / Selector / Value | Opsional per step |
| Metadata (JSON) | Opsional per step, harus JSON valid |

Baris berikutnya kosongkan kolom case meta; isi hanya step. Format lama (`Feature Folder` flat, `Severity`, `Case Type` = `Sanity` → `Other`, `Scenario Name` + `Type`) masih diterima. Header tidak peka huruf besar/kecil.

Saat import: `scenarioCode` mengikuti prefix project (root folder), teks rich-text (`<b>/<i>/<u>`) disanitasi sama seperti form case, dan folder path `Project / Modul / Fitur` dibuat bertingkat di sidebar.

---

## Fase A — Case details & Manual Run

On **Scenarios → Open** a case:

1. **Details**
   - **Priority** / **Type** — colored selects (LOW→CRITICAL, Functional/Regression/Smoke/Other)
   - **Precondition** — text
   - **Expected result** — case-level text + **screenshot images** (PNG/JPG/WEBP/GIF); click **Simpan detail** for text
   - **PIC**, **Steps** (per-step expected result still available in the step form)
2. **Mode** defaults to **Manual checklist**
3. **Manual Run** — shows precondition + expected result/images; mark each step; Failed/Blocked require notes (+ optional Bug)
4. Switch to **Automated** to show **Record** and Playwright Run

Also available from **Execution**: select scenario → Mode Manual → Manual Run.

---

## Fase B — Attachments, Runs tab, last result

Case tabs:

- **Attachments** — general evidence (PNG/JPG/WEBP/GIF/PDF); expected-result images live under Details (`kind=EXPECTED_RESULT`)
- Cap: **16** files per case · **8MB** each
- **Runs** — execution history for this case + % complete
- **History** — audit log when you save Details field changes (includes `expectedResult`)

Repository list shows **Last result** (Passed / Failed / Running + %).

---

## Fase C — Multi-case Test Runs + bulk + audit

### Role-aware tips

Hover tips stay on **primary actions** (Create, Edit, Delete, Retest, Share, Checklist, …) and on the **compact icon sidebar** (when labels are hidden). Text differs by role (e.g. VIEWER sees read-only wording). Page titles no longer show `?` icons.

### Test Runs menu

1. **Test Runs → Create Run** — cases appear **grouped by feature folder** (1 folder = 1 fitur)
2. Filter by fitur, or **Select fitur** to pick all cases in that folder (or mix several fitur)
3. Open run → cases listed under each feature header → Pass/Fail/Blocked/Skip (or **Checklist**)
4. After Pass/Fail/Blocked/Skip, the panel **auto-advances** to the next case
5. Each case shows **Diuji Nx** (attempt count in this run). Use **Retest** on a finished case (or **Retest failed** in the header) to reset to NOT_RUN and bump the attempt — run stays the same
6. **Edit** (owner) — change title/description anytime; **Delete** removes the whole run. On OPEN runs, trash on a row removes that case from the run. VIEWER: read-only (no Edit/Delete)
7. **Close / Seal** when the cycle is done (results locked)

Tip: name the run after the features, e.g. `Sprint 12 · Login + Checkout`.

### Progress on the list & detail

Progress counts are shown in full words and colored:

| Label | Meaning | Color |
|-------|---------|--------|
| **Passed** | Case marked Pass | Green |
| **Failed** | Case marked Fail | Red |
| **Blocked** | Case marked Blocked | Amber |
| **Skipped** | Case marked Skip | Slate / muted |

Detail / share pages also show **not run** and **%** complete.

### Share & download report (OPEN or CLOSED)

From the Test Run **detail** header (works while the run is still **OPEN** and after **CLOSED**):

| Action | What it does |
|--------|----------------|
| **Share** | Creates a public read-only link (`/share/test-runs/:token`) — no login; progress + case results by feature folder + **related bugs**. Create / copy / revoke from the share modal. |
| **Excel** | Downloads `.xlsx` (Summary + Cases + **Bugs** sheets) |
| **PDF** | Downloads a printable PDF report (cases + **Related bugs** section) |

Related bugs = issues linked to any case (scenario) or checklist execution in the run. Shown on the detail page, share page, PDF, and Excel. Uploaded bug attachments (screenshots) are viewable as thumbnails with a preview popup on the detail page, on the share page, and are embedded inline in the PDF report (Excel lists the attachment file names).

API: `POST/GET/DELETE /api/test-runs/:id/share(s)`, `GET /api/test-runs/:id/export?format=pdf|excel`, public `GET /api/public/shared-test-runs/:token`.

### Bulk on Scenarios

- **Create Test Run** — start a multi-case cycle from selected rows  
- **Auto Run** — sequential Playwright (headless)  
- **Move…** / **Set PIC…**

---

## Roles (recommended menus)

| Role | Menus |
|------|--------|
| **ADMIN** | All + Settings admin |
| **LEAD** | All testing (Main + Tools) |
| **USER (Tester)** | Dashboard, Scenarios, Test Runs, Execution, Environments, Reports, Analytics, Bugs |
| **VIEWER** | Dashboard, Scenarios, Test Runs, Reports, Analytics, Bugs (no Execution / Tools). **Test Runs are team-readable** (can open everyone's runs read-only; Pass/Fail/Close/Share only for the owner). |

Presets live in `backend/src/constants/roles.js` and `frontend/src/constants/roles.js`. Admins can still customize per user in Admin → Users / Menus.

---

## Dashboard reminders

Unfinished / stuck / empty draft scenarios appear on the Dashboard.

- **Sembunyikan / Hide** — collapse the panel (can **Tampilkan** again)
- **Nanti aja** — dismiss visible items for today
- Per-item **X** — dismiss one item for today

---

## Tools menu (sidebar)

Admin/LEAD tools sit under the **wrench** icon (Visual Regression, Chains, API Testing, Scheduler, Parallel, Smoke/Stress/Security, Browser Test). The flyout opens above Help/Settings so icons are not clipped by the scrollable main nav.

---

## Related docs

- [RUN_INTERNAL.md](./RUN_INTERNAL.md) — public vs internal URL / local agent  
- [API_ENDPOINTS.md](./API_ENDPOINTS.md) — REST reference  
- [../README.md](../README.md) — product overview  
- In-app **How to use** (sidebar help) — same flows for QA
