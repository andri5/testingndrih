# MCP Setup (AI tooling)

MCP (Model Context Protocol) is **optional developer tooling** — nothing in the app runtime depends on it.
This document lists the MCP servers that fit this repo, where the config lives, and how to enable them in
VS Code (Copilot Agent mode) and Cline.

| Item | Value |
|------|-------|
| Workspace config (VS Code) | `.vscode/mcp.json` — **gitignored** (`gitignore` line 33), per-machine |
| Shared DB config (committed) | `scripts/mcp/dbhub.toml` — read-only DBHub definition, DSN injected via `DSN` env |
| Cline config | `%USERPROFILE%\.cline\data\settings\cline_mcp_settings.json` (Cline 4.x; legacy VS Code path `<globalStorage>/settings/` is auto-migrated) |
| Secrets | never in git — DSN is asked at start via `promptString` input, tokens stay in the client |

---

## Recommended servers

| Name | Server | Why it fits this repo |
|------|--------|-----------------------|
| `playwright` | `npx -y @playwright/mcp@latest` | Repo already runs Playwright 1.58 (backend) + 1.65 (frontend); lets the agent open `http://localhost:3001`, read the accessibility tree, and debug E2E specs in `frontend/e2e/` |
| `dbhub-readonly` | `npx -y @bytebase/dbhub@latest --config scripts/mcp/dbhub.toml` | Inspect Prisma tables (`Scenario`, `Execution`, `StepResult`, …) with only 4 tools: `execute_sql` (read-only), `search_objects`, `explain_sql`, `health_check`. Replaces the archived `@modelcontextprotocol/server-postgres` |
| `context7` | `https://mcp.context7.com/mcp` (Streamable HTTP) | Up-to-date docs for React 18 / Vite 5 / Prisma / Playwright — no local install |
| `github` | `https://api.githubcopilot.com/mcp/` (Streamable HTTP, OAuth) | CI runs, PR / issue, releases — repo has 4 workflows + semantic-release. Needs a one-time GitHub OAuth approval in the client |
| `composio` (optional) | hosted (Slack / Gmail / Sheets connectors) | Notify QA results to Slack/Sheets without writing integration code |

### Why not `prisma mcp`?

The Prisma MCP server (`https://mcp.prisma.io/mcp`) only manages **Prisma Postgres / Prisma Compute / Object Storage**
resources on a Prisma account. This project runs a **self-hosted PostgreSQL 16 in Docker** with Prisma 5.22, so DBHub
is the right tool; `prisma mcp` is not available on Prisma 5 (and `prisma@latest` is now Prisma 8).

---

## 1. VS Code (Copilot Agent mode)

`.vscode/mcp.json` is already present in this workspace:

```json
{
  "servers": {
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--headless", "--isolated",
               "--output-dir", "${workspaceFolder}/frontend/test-results/mcp"]
    },
    "dbhub-readonly": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@bytebase/dbhub@latest", "--transport", "stdio",
               "--config", "${workspaceFolder}/scripts/mcp/dbhub.toml"],
      "env": { "DSN": "${input:dbhub-dsn}" }
    },
    "context7": { "type": "http", "url": "https://mcp.context7.com/mcp" },
    "github": { "type": "http", "url": "https://api.githubcopilot.com/mcp/" }
  },
  "inputs": [
    { "id": "dbhub-dsn", "type": "promptString",
      "description": "PostgreSQL DSN (read-only user recommended)", "password": true }
  ]
}
```

Steps:

1. Open the workspace — VS Code detects `.vscode/mcp.json`.
2. Command Palette → **MCP: List Servers** → **Start** the ones you need (or click *Start* on the CodeLens line above the server entry).
3. For `dbhub-readonly`, VS Code asks for the DSN once per session, e.g.
   `postgresql://testingndrih_user:devonly-db-password@127.0.0.1:5434/testingndrih?sslmode=disable`
   — host port **5434** (Docker Postgres is published on 5434, not 5432; see `docker-compose.yml` and `backend/.env`).
4. For `github`, the first start opens a browser for GitHub OAuth consent — approve it once and the server becomes available
   (tools: CI runs / logs, issues, PRs, releases).
5. Switch Copilot Chat to **Agent** mode and use the tools.

> `.vscode/` is gitignored, so this file is local-only. To share the setup with the team, share this doc and
> `scripts/mcp/dbhub.toml`; each developer keeps their own `.vscode/mcp.json` and can add tokens freely.

---

## 2. Cline extension

Cline (installed here: `saoudrizwan.claude-dev` 4.1.28) stores MCP servers in

```
%USERPROFILE%\.cline\data\settings\cline_mcp_settings.json
```

(override with the `CLINE_MCP_SETTINGS_PATH` env var; older builds used
`%APPDATA%\Code\User\globalStorage\saoudrizwan.claude-dev\settings\cline_mcp_settings.json`, which Cline migrates once)


Open it from the Cline panel → **MCP Servers** → **Configure MCP Servers** (creates the file on first use), then paste
(the file already contains this config on this machine — reload the VS Code window afterwards so Cline re-reads it):

```json
{
  "mcpServers": {
    "playwright": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@playwright/mcp@latest", "--headless", "--isolated",
               "--output-dir", "d:/testingndrih-1/frontend/test-results/mcp"],
      "disabled": false,
      "autoApprove": [],
      "timeout": 60
    },
    "dbhub-readonly": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@bytebase/dbhub@latest", "--transport", "stdio",
               "--config", "d:/testingndrih-1/scripts/mcp/dbhub.toml"],
      "env": { "DSN": "postgresql://mcp_ro:change-me@127.0.0.1:5434/testingndrih?sslmode=disable" },
      "disabled": false,
      "autoApprove": [],
      "timeout": 60
    },
    "context7": {
      "type": "streamableHttp",
      "url": "https://mcp.context7.com/mcp",
      "disabled": false,
      "autoApprove": [],
      "timeout": 60
    },
    "github": {
      "type": "streamableHttp",
      "url": "https://api.githubcopilot.com/mcp/",
      "disabled": true,
      "autoApprove": [],
      "timeout": 60
    }
  }
}
```

Cline has no `promptString` input, so the DSN is written literally in that file. It lives in your user profile, not in
the repo — still, prefer a **read-only DB role** (see *Security*).

`github` ships **disabled** there: in the Cline panel → **MCP Servers** toggle it on, then use **Authorize OAuth**
(browser consent). Leave it off if you do not need CI / PR tools — every enabled server adds tool schemas to the prompt.

---

## 3. Database server (`scripts/mcp/dbhub.toml`)

```toml
[[sources]]
id = "testingndrih-dev"
dsn = "${DSN}"          # injected by the MCP client, never stored here

[[tools]]
name = "execute_sql"
source = "testingndrih-dev"
readonly = true
max_rows = 200
```

How read-only mode works (DBHub ≥ 0.22.6): the statement is parsed with the real PostgreSQL parser, then executed inside
a `BEGIN READ ONLY` transaction — a write is rejected even if the parser is bypassed (`READONLY_VIOLATION`).
`explain_sql` and `health_check` are always read-only.

Prerequisite: the database container must be running.

```powershell
docker compose up -d postgres      # container: testingndrih-db, host port 5434
docker ps --format "{{.Names}} | {{.Status}}"
```

Manual smoke test (HTTP transport, `stdio` is what the MCP client uses):

```powershell
$env:DSN = "postgresql://testingndrih_user:devonly-db-password@127.0.0.1:5434/testingndrih?sslmode=disable"
npx -y @bytebase/dbhub@latest --transport http --host 127.0.0.1 --port 8099 --config scripts/mcp/dbhub.toml
# http://127.0.0.1:8099/healthz  ·  workbench: http://127.0.0.1:8099
```

---

## Security

- **Never commit tokens or DSNs.** `.vscode/` is gitignored on purpose; `scripts/mcp/dbhub.toml` only holds `${DSN}`.
- **Read-only is a guardrail, not a permission boundary.** Create a dedicated PostgreSQL role instead of reusing the
  app/migrate user, and give the MCP server that DSN:

  ```sql
  CREATE ROLE mcp_ro LOGIN PASSWORD 'change-me';
  GRANT CONNECT ON DATABASE testingndrih TO mcp_ro;
  GRANT USAGE ON SCHEMA public TO mcp_ro;
  GRANT SELECT ON ALL TABLES IN SCHEMA public TO mcp_ro;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO mcp_ro;
  ```

- **Never point an MCP server at the production database** (`testsambilngopi.my.id`) — local Docker Postgres only.
- `playwright` runs with `--isolated` (in-memory profile) and `--headless`, so it never touches the real browser
  profile, cookies, or saved logins.

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| Server stuck while starting on first run | `npx` downloads the package once (DBHub pulls `libpg-query` + deps). Run the command once in a terminal to warm the npm cache |
| `spawn npx ENOENT` on Windows | Wrap the command: `"command": "cmd", "args": ["/c", "npx", "-y", "@bytebase/dbhub@latest", ...]` |
| Playwright MCP cannot find a browser | It defaults to the Chrome channel — run `npx playwright install chrome`, or switch to `--browser msedge` (Edge ships with Windows) |
| DBHub: `connection refused` / timeout | `docker compose up -d postgres`; confirm host port **5434** (`DB_PORT` in `.env`), not 5432 |
| `DSN` not substituted | The client must pass `DSN` in the server `env` — `${DSN}` is interpolated by DBHub, not by VS Code |
| `READONLY_VIOLATION` on a normal `SELECT` | DBHub's read-only parser rejects dynamic-SQL helpers such as `query_to_xml(...)` / `format(...)` — rewrite as a plain `SELECT` (or `UNION ALL`) |
| Tool list looks outdated after editing `dbhub.toml` | On stdio transport clients discover tools once at startup — restart the MCP server |

---

## Related docs

- [SETUP.md](./SETUP.md) — local install, Docker Postgres, env vars
- [TESTING.md](./TESTING.md) — Jest / Vitest / Playwright E2E commands
- [RUN_INTERNAL.md](./RUN_INTERNAL.md) — hybrid local agent (REST polling, **not** MCP)
- [`../scripts/README.md`](../scripts/README.md) — scripts layout, including `scripts/mcp/`
