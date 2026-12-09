# Project Structure

High-level map of the **Test Sambil Ngopi** monorepo (canonical folder layout).

**Last updated:** December 2026 · **Version:** 1.22.x

---

## Repository layout

```
testingndrih/
│
├── backend/                      # Node.js API + Playwright automation
│   ├── src/
│   │   ├── controllers/          # HTTP handlers (auth, scenarios, execution, recorder, site, …)
│   │   ├── services/             # Business logic (33+ services)
│   │   ├── routes/               # Express routers mounted at /api/*
│   │   ├── middleware/           # JWT auth, API token auth, admin auth
│   │   ├── lib/                  # Prisma, browser launcher, logger, production security
│   │   ├── constants/            # Menu permissions, shared constants
│   │   └── utils/                # JWT, password, roles, networkReachability, image diff, Turnstile
│   ├── prisma/
│   │   ├── schema.prisma         # Database models
│   │   └── migrations/           # SQL migrations
│   ├── scripts/                  # seed, docker-entrypoint, DB maintenance
│   ├── tests/                    # Integration, security, database suites
│   └── uploads/                  # Screenshots, videos (gitignored)
│
├── frontend/                     # React 18 + Vite SPA
│   ├── src/
│   │   ├── pages/                # Route-level screens (landing, app, admin, help)
│   │   ├── components/           # Layout (icon rail), ScenarioFolderTree,
│   │   │   │                     # ScenarioRepositoryTable, modals, …
│   │   │   ├── landing/          # Public site: nav, footer, carousel, feedback
│   │   │   ├── security/         # Security scan UI widgets
│   │   │   ├── smoke/            # Smoke test runner / history / summary
│   │   │   ├── stress/           # Stress test runner / history / metrics
│   │   │   └── ui/               # Shared primitives (Button, Card, Spinner)
│   │   ├── store/                # Zustand (auth, settings, scenarios, folders, …)
│   │   ├── services/             # Axios API client
│   │   ├── hooks/                # useNavScrollSpy, useScrollReveal, …
│   │   ├── i18n/                 # Landing page copy (EN / ID)
│   │   ├── constants/            # Menu permissions, welcome splash
│   │   └── utils/                # landingRoutes, validation, export
│   ├── e2e/                      # Active Playwright specs (CI + prod monitor)
│   └── public/                   # favicon, maintenance.html, sitemap
│
├── docs/                         # Documentation (see docs/README.md)
│   ├── PROJECT_STRUCTURE.md      # This file
│   ├── ARCHITECTURE.md
│   ├── SETUP.md
│   ├── TESTING.md
│   ├── SECURITY_TESTING.md       # Pentest & OWASP guide
│   ├── API_ENDPOINTS.md
│   ├── DEPLOYMENT.md             # Dev → approve → deploy (.my.id)
│   ├── RUN_INTERNAL.md
│   └── examples/                 # CI workflow templates
│
├── scripts/                      # Ops scripts (see scripts/README.md)
│   ├── deploy/                   # deploy-production, maintenance-mode
│   ├── local-agent/              # Hybrid VPN agent for private targets
│   ├── notify/                   # Telegram deploy notifications
│   └── ops/                      # health-check, secrets, runner setup
│
├── deploy/
│   └── nginx/                    # Example reverse-proxy config (prod often uses Caddy)
│
├── .github/workflows/
│   ├── ci.yml                    # Lint + backend test + platform E2E
│   ├── release.yml               # semantic-release
│   ├── deploy-production.yml     # VPS deploy (self-hosted runner)
│   ├── post-maintenance-deploy.yml
│   ├── promote-user-admin.yml    # Ops: promote a user to admin
│   ├── transfer-primary-admin.yml# Ops: transfer primary admin
│   └── (example → docs/examples/ci-run-scenario.example.yml)
│
├── docker-compose.yml
├── Dockerfile
├── package.json                  # npm workspaces root
├── README.md
└── CHANGELOG.md
```

---

## Backend modules

| Module | Path | Responsibility |
|--------|------|----------------|
| **Auth** | `controllers/authController.js` | Login, register, password reset |
| **Site / landing** | `services/siteService.js` | Public feedback, page view analytics |
| **Scenarios** | `services/scenarioService.js` | CRUD, duplicate, stats |
| **Test steps** | `services/testStepService.js` | Step CRUD, reorder, batch |
| **Recorder** | `services/recorderService.js` | Client-direct / proxy / Playwright sessions, inject script |
| **Reachability** | `utils/networkReachability.js` | Detect public vs internal (private IP) targets |
| **Execution** | `services/executionService.js` | Playback, screencast/browser runner, screenshots, cancel |
| **Retry engine** | `services/retryEngineService.js` | Flaky step retries |
| **Chains** | `services/chainService.js` | Multi-scenario workflows |
| **Scheduler** | `services/schedulerService.js` | Cron jobs |
| **Analytics** | `services/analyticsService.js` | Dashboard metrics |
| **Smoke / stress / security** | `*TestService.js` | Specialized test runners |
| **Visual regression** | `visualRegressionService.js` | Baseline & diff |
| **Environments** | `environmentService.js` | Variables & secrets |
| **Users** | `userService.js` | Admin user CRUD, menu permissions |
| **CI** | `controllers/ciController.js` | API token scenario runs |
| **AI** | `services/aiService.js` | Scenario suggestions (optional) |
| **Notifications** | `notificationService.js` | Email / webhook settings |

**Recorder HTTP surface** (`routes/recorderRoutes.js`):
- `GET /api/recorder/target-info` — public vs internal (auth)
- `POST /api/recorder/start|stop` — session lifecycle (auth)
- `GET /api/recorder/status/:scenarioId` — live steps (auth)
- `GET /api/recorder/proxy` · `GET /api/recorder/asset` — HTML/asset proxy (no auth)
- `GET /api/recorder/client-gate` · `GET /api/recorder/inject.js` — client-direct gate + script
- `POST /api/recorder/client-step/:scenarioId` — cross-origin steps (`X-Record-Token`)
- `POST /api/recorder/step/:scenarioId` · `POST /api/recorder/save/:scenarioId` — JWT step ingest / persist

**Entry point:** `backend/src/server.js` — mounts all `/api/*` routes and serves built frontend in Docker.

---

## Frontend pages (by area)

| Area | Pages |
|------|-------|
| **Public** | Landing (`/`, `/id`), About (`/about`, `/id/about`), LandingNotFound |
| **Auth** | Login, Register, ForgotPassword, ResetPassword |
| **Core** | Dashboard, Scenarios, ScenarioDetail (dual recording overviews), Execution, Reports, Analytics, Settings |
| **Admin tools** | SmokeTestPage, StressTestPage, SecurityTest, ApiTesting, VisualRegression, Environments, Chains, ChainBuilder, ChainExecutor, Scheduler, Parallel, BrowserMatrix |
| **Share** | SharedRunPage (`/share/runs/:token`), SharedBugPage (`/share/bugs/:token`), SharedTestRunPage (`/share/test-runs/:token`) |
| **System** | Maintenance, SessionExpired, Forbidden, ServerError, NotFound |
| **Help** | SmokeTestHelp, StressTestHelp, SecurityTestHelp |

**Routing:** `frontend/src/App.jsx` — `ProtectedRoute` + `AdminRoute` + public landing routes.

**Public routing:** English default at `/` and `/about`; Indonesian at `/id` and `/id/about`. See `utils/landingRoutes.js`.

---

## Data flow (record → execute)

```mermaid
flowchart LR
  A[User UI] --> B[Express API]
  B --> T[target-info / start]
  T --> CD[client-direct gate]
  T --> PX[HTML proxy]
  CD --> Inj[Inline inject on real origin]
  PX --> Inj2[Injected recorder in proxy tab]
  Inj --> CS[client-step or step API]
  Inj2 --> CS
  CS --> C[recorderService session]
  C --> F[(PostgreSQL)]
  A --> G[executionService]
  G --> D[Playwright on real URL]
  G --> F
```

**Modes:** `client-direct` (default; required for internal/VPN) · `proxy` (optional, public only) · `playwright` (local headed, opt-in).

**Playback isolation:** Each cloud Run uses Playwright `browser.newContext()` (ephemeral, no `storageState`) — Incognito-like. Chromium `--incognito` is **not** used (breaks CDP screencast / live viewer). The Browser Runner popup cannot be forced into Chrome Incognito from the web app.

**Quick Record:** Create-menu item is **ADMIN-only**; regular users use Create Manual / Templates / Import.

---

## Product roadmap (planned)

High-level product plan (not implemented until a phase is explicitly approved). Summary also in [`README.md`](./README.md#product-roadmap).

| Phase | Focus | Status | Notes |
|-------|--------|--------|--------|
| **P0** | Cloud Run + private/internal URLs | **Done** | Preflight + UI badge + block in production; env `ALLOW_PRIVATE_NETWORK_EXECUTION` for on-prem |
| **P1** | Scenario quality & UX | **Done** | NAVIGATE validation; self-heal surfaced in StepResultCard |
| **P2** | Hybrid local agent | **Done** | Durable `AgentJob` DB queue; results → Execution/StepResult; UI polling |
| **P3** | Observability, collab, scale | **Partial** | Run quota + secret redaction + shareable run links; flaky productization TBD |

### P0 — Run internal (implemented)

- Reuses [`backend/src/utils/networkReachability.js`](./backend/src/utils/networkReachability.js) via `preflightExecutionTargets` before execute
- UI badge public vs internal on Scenario Detail; hard-block when `executionBlocked`
- Actionable `formatPlaywrightNavigationError` on `page.goto` failures
- Production blocks private IPs unless `ALLOW_PRIVATE_NETWORK_EXECUTION=true`
- Guide: [`docs/RUN_INTERNAL.md`](./docs/RUN_INTERNAL.md)

**Touched:**
- `backend/src/utils/networkReachability.js`
- `backend/src/controllers/executionController.js`
- `backend/src/services/executionService.js`
- `frontend/src/pages/ScenarioDetailPage.jsx`

### P1 — Scenario quality & UX (implemented)

- Validate NAVIGATE URL on step save; scenario-URL fallback on execute
- Surface self-heal locator changes in run results (`StepResultCard`)

### P2 — Hybrid local agent (done)

```mermaid
flowchart TB
  UI[Scenario Detail Queue] --> API[/api/agent]
  API --> DB[(AgentJob + Execution)]
  Agent[local-agent on VPN PC] -->|claim/complete| API
  Agent -->|Playwright| Private[Private staging URL]
  DB --> History[Step results in UI]
```

**Touch points:** `AgentJob` Prisma model, `agentJobService.js`, `agentRoutes.js`, `scripts/local-agent/`, Scenario Detail status panel + poll.

### P3 — Observability, collaboration, scale (partial)

- Concurrent-run quota: `MAX_CONCURRENT_RUNS_PER_USER` (default 2)
- Mask FILL password-like values in error payloads (`secretRedaction.js`)
- **Shareable execution run links (done):** `ExecutionShareLink` + `GET /api/public/shared-runs/:token` + SPA `/share/runs/:token`; redacted DTO (no step values / scenario URL). Owner creates/revokes from Execution page or Scenario Detail. Screenshot/video files remain on public static mounts (obscurity) for v1.
- **Shareable Test Run reports (done):** `TestRunShareLink` + `GET /api/public/shared-test-runs/:token` + SPA `/share/test-runs/:token`. Works for **OPEN** (in progress) and **CLOSED** runs. Owner creates/revokes from Test Run detail (**Share**). PDF/Excel via `GET /api/test-runs/:id/export?format=pdf|excel`.
- Still planned: full flaky productization, deeper media ACL

---

## Configuration files

| File | Purpose |
|------|---------|
| `.env.example` | Docker / full-stack template |
| `backend/.env.example` | Local API development (`RECORDING_MODE`, CORS, …) |
| `backend/.env.test.example` | Test database |
| `frontend/playwright.config.js` | E2E browser projects |
| `backend/jest.config.js` | Unit test config |
| `backend/jest.security.config.js` | OWASP / security test config |
| `.releaserc.json` | semantic-release rules |
| `commitlint.config.js` | Conventional commit lint |

---

## UI defaults (2026)

- **Theme:** Light (teal brand `#0F766E`, warm coffee neutrals)
- **App language:** English
- **Landing:** Bilingual EN (default) / ID via URL prefix
- **Roles:** `ADMIN` (full tools) · `USER` (core testing, menu-assignable)
- **Primary admin:** `ADMIN_EMAIL` in `.env`

---

## Related docs

| Need | Go to |
|------|-------|
| Install locally | [`docs/SETUP.md`](./docs/SETUP.md) |
| Deploy production | [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) |
| API list | [`docs/API_ENDPOINTS.md`](./docs/API_ENDPOINTS.md) |
| Run tests | [`docs/TESTING.md`](./docs/TESTING.md) |
| Security / pentest | [`docs/SECURITY_TESTING.md`](./docs/SECURITY_TESTING.md) |
| Architecture deep-dive | [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) |
| Product roadmap (summary) | [`README.md` § Product roadmap](./README.md#product-roadmap) |
| Script reference | [`scripts/README.md`](./scripts/README.md) |
