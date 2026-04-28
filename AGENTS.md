# Repository Guidelines

## Project Structure & Module Organization
- `metis-api/`: Main backend (Fastify + TypeScript, ESM).
  - `src/modules/`: Domain logic (`orchestrator`, `memory`, `tool-runner`, `kb`, `mcp-server`, `pricing`, `secrets`).
  - `src/routes/`: API surfaces (`v1`, `compat`, `mcp.route.ts`).
  - `src/queue/`: BullMQ producers/workers.
  - `src/executor/`: Deno/Python execution clients.
- `metis-python-executor/`: FastAPI sidecar for Python code execution.
- `supabase/migrations/`: Ordered SQL migrations (timestamp-prefixed).
- `docs/parity/`: Recreation audit artifacts (manifest, diffs, verification logs).

## Frontend Integration Contract (metis-api)
Use this section as the API source-of-truth when building a new frontend app.

### Transport + Base
- Base URL (local): `http://127.0.0.1:3010`
- Health check (no auth): `GET /health`
- Main API prefix: `/api/v1`
- Content type: JSON by default, except KB file ingestion (`multipart/form-data`).

### Auth Model (Critical)
- Every protected route uses `Authorization: Bearer ...`.
- Two supported auth modes:
  - JWT mode: `Authorization: Bearer <supabase_jwt>`
  - API key mode: `Authorization: Bearer <project_id>:<api_key>` (raw key lookup also supported internally)
- JWT mode also requires `X-Project-Id: <project_id>` for most `/api/v1/*` routes.
- JWT `/api/v1/me/*` routes are special: no `X-Project-Id` required.
- Auth is skipped for:
  - `/health`
  - `/mcp`
  - `/api/v1/webhooks/:token`
- Typical auth failures:
  - `401` missing/invalid auth headers
  - `403` valid JWT but user not allowed on target project

### Response + Error Shape
- Success responses are generally wrapped as `{ data: ... }`.
- Most route-level errors are `{ error: string }` with `4xx/5xx`.
- OpenAI-compatible endpoint `/api/v1/chat/completions` returns OpenAI-style error objects on some failures:
  - `{ error: { message, type } }`
- `DELETE` endpoints commonly return `204` with empty body.

### Core API Surface For New Frontend
Group UI modules around these route families:

- Agents
  - `GET /api/v1/agents`
  - `GET /api/v1/agents/:id`
  - `POST /api/v1/agents`
  - `PATCH /api/v1/agents/:id`
  - `DELETE /api/v1/agents/:id`
  - `POST /api/v1/agents/:id/publish`
  - `POST /api/v1/agents/:id/unpublish`

- Agent Tool Attachments
  - `GET /api/v1/agents/:agentId/tools`
  - `POST /api/v1/agents/:agentId/tools`
  - `PATCH /api/v1/agents/:agentId/tools/:toolId`
  - `DELETE /api/v1/agents/:agentId/tools/:toolId`

- Tools + Tool Testing
  - `GET /api/v1/tools`
  - `GET /api/v1/tools/:id`
  - `POST /api/v1/tools`
  - `PATCH /api/v1/tools/:id`
  - `DELETE /api/v1/tools/:id`
  - `POST /api/v1/tools/:id/run-step` (body: `step_index`, `input`, optional `pinned_outputs`)
  - `POST /api/v1/tools/:id/run` (body: `input`)

- Persistent Tool Runs
  - `POST /api/v1/tools/:id/runs`
  - `GET /api/v1/tool-runs`
  - `GET /api/v1/tool-runs/:id`

- Agent Runs + Usage
  - `GET /api/v1/runs` (`agent_id`, `conversation_id`, `limit<=200`)
  - `GET /api/v1/runs/:id`
  - `GET /api/v1/agents/:id/usage` (`from`, `to`)

- Conversations
  - `GET /api/v1/conversations` (`agent_id`, `limit<=200`)
  - `GET /api/v1/conversations/messages?conversation_id=...` (preferred)
  - `GET /api/v1/conversations/:id/messages` (legacy compat)
  - `DELETE /api/v1/conversations?conversation_id=...`

- Knowledge Base (RAG)
  - `GET /api/v1/kb`
  - `POST /api/v1/kb`
  - `GET /api/v1/kb/:id`
  - `DELETE /api/v1/kb/:id`
  - `POST /api/v1/kb/:id/ingest` (`type: text|url`)
  - `POST /api/v1/kb/:id/ingest-file` (multipart upload)
  - `GET /api/v1/kb/:id/documents`
  - `GET /api/v1/kb/:id/documents/:docId`
  - `DELETE /api/v1/kb/:id/documents/:docId`
  - `POST /api/v1/kb/:id/search` (`query`, optional `top_k<=50`)

- Me / Workspace Bootstrap (JWT path)
  - `GET /api/v1/me/projects`
  - `POST /api/v1/me/setup`
  - `POST /api/v1/me/join`

- Secrets + Project API Key
  - `GET /api/v1/secrets` (names only; values never returned)
  - `PUT /api/v1/secrets/:name`
  - `DELETE /api/v1/secrets/:name`
  - `POST /api/v1/project/api-key/regenerate` (returns new raw key once)

- MCP Connections
  - `GET /api/v1/mcp-connections`
  - `POST /api/v1/mcp-connections` (returns full key once; store immediately in UI flow)
  - `DELETE /api/v1/mcp-connections/:id`

- Triggers + Webhooks
  - `POST /api/v1/agents/:id/trigger`
  - `GET /api/v1/agents/:agentId/triggers`
  - `POST /api/v1/agents/:agentId/triggers`
  - `PATCH /api/v1/agents/:agentId/triggers/:triggerId`
  - `DELETE /api/v1/agents/:agentId/triggers/:triggerId`
  - `GET /api/v1/webhooks/:token` (public)
  - `POST /api/v1/webhooks/:token` (public)

- LLM Providers
  - `GET /api/v1/llm-providers`
  - `POST /api/v1/llm-providers`
  - `PATCH /api/v1/llm-providers/:id`
  - `DELETE /api/v1/llm-providers/:id`

- Migration / Import-Export
  - `GET /api/v1/migration/export/:agentId`
  - `POST /api/v1/migration/import`

- Invites
  - `GET /api/v1/invites`
  - `POST /api/v1/invites`
  - `DELETE /api/v1/invites/:id`

- OpenAI-compatible Chat
  - `POST /api/v1/chat/completions`
  - Supports non-stream + SSE streaming (`stream: true`)
  - Optional headers: `X-Conversation-Id`, `X-Params` (JSON string)

### Frontend Implementation Notes
- Build a single API client that can switch between JWT mode and project API key mode.
- In JWT mode, inject `X-Project-Id` automatically except for `/api/v1/me/*`.
- Treat returned IDs as authoritative and avoid client-side ID assumptions.
- Enforce UI query limits at 200 for list endpoints that cap server-side.
- Expect asynchronous execution patterns:
  - `/agents/:id/trigger` queues runs.
  - `/chat/completions` may poll internally (non-stream) or emit SSE chunks (stream).
- For `/mcp-connections` and `/project/api-key/regenerate`, show a one-time secret reveal UX with explicit copy/download affordance.
- Prefer optimistic UI only where route semantics are clear (`PATCH`/`DELETE`), and reconcile with server response payloads.

## Build, Test, and Development Commands
Run from `metis-api/` unless noted.
- `npm run dev`: Start API in watch mode (`tsx watch src/index.ts`).
- `npm run build`: TypeScript compile to `dist/`.
- `npm start`: Run compiled server (`dist/index.js`).
- `npm test`: Run Vitest test suite once.
- `npm run test:watch`: Watch mode for local iteration.
- `npm run test:coverage`: Coverage report.
- `docker compose up -d` (repo root): Start local stack (requires `metis-api/.env`).

## Coding Style & Naming Conventions
- Language: TypeScript ESM (`"type": "module"`); use `.js` in local import paths.
- Indentation: 2 spaces; keep files focused by responsibility.
- Naming:
  - Files: kebab-case with domain suffixes (e.g., `auth.plugin.ts`, `agent-run.worker.ts`).
  - Tests: `*.test.ts` next to target module.
  - Types/interfaces: PascalCase; functions/vars: camelCase.
- Prefer minimal, targeted comments over verbose inline narration.

## Testing Guidelines
- Framework: Vitest (`metis-api/vitest.config.ts`).
- Add/update tests for route behavior, module logic, and regressions.
- Keep test names behavior-driven (e.g., `it('rejects missing auth header')`).
- Before PR, run: `npm test` and `npm run build`.

## Commit & Pull Request Guidelines
- Follow existing commit style: `<type>: <summary>` (e.g., `feat: ...`, `test: ...`, `chore: ...`).
- Keep commits scoped and atomic by module or task slice.
- PRs should include:
  - What changed and why.
  - Verification evidence (test/build commands and results).
  - Migration impact (`supabase/migrations/*`) and config changes (`.env`, compose).
  - Screenshots/log snippets only when they clarify runtime behavior.

## Frontend Design System (metis-ui)

### Visual Direction: Pentagram Discipline
The UI follows a **Pentagram-inspired design philosophy**: maximum contrast, editorial typography, and a single electric blue accent against a strict black-and-white palette.

### Design Tokens
| Token | Value | Usage |
|-------|-------|-------|
| `--background` | `#ffffff` | Page background |
| `--foreground` | `#0a0a0a` | Primary text (ink) |
| `--primary` | `#0066ff` | Electric blue — CTAs, active states, handles |
| `--muted` | `#f5f5f5` | Subtle backgrounds, secondary surfaces |
| `--sidebar` | `#0a0a0a` | Dark ink sidebar background |
| `--border` | `rgba(0,0,0,0.08)` | Hairline borders everywhere |
| `--radius` | `0.5rem` | Universal corner radius |

### Layout Architecture
- **Sidebar**: Fixed 64px icon-only dark slab (`#0a0a0a`). Active state uses `#0066ff` indicator. No text labels, tooltips on hover.
- **Header**: Sticky top bar with border-bottom, white background, page title + search + project switcher.
- **Content**: Full-width fluid layout with `p-4 md:p-6` padding. No max-width constraint — respects viewport.

### Page Layout Patterns
- **Overview**: Bento grid — 3-column responsive grid with mixed card sizes (2-wide hero + 1-wide sidebar).
- **List pages** (Agents, Tools, KB, Runs, Conversations): Filter bar + card grid (1-col mobile, 2-col desktop).
- **Editor pages** (Agent Editor, Tool Editor): Two-column XL layout (editor left, inspector/tester right).
- **Detail pages**: Two-column split (content left, metadata/actions right).

### Component Conventions
- **Primary action**: `bg-[#0066ff]` with white text, `rounded-md`, `h-9` or `h-10`.
- **Secondary action**: `variant="outline"` or muted background.
- **Danger action**: `text-destructive` with `hover:bg-destructive/5`.
- **Cards**: `metis-panel` (white bg, border, shadow-sm) or `metis-panel-soft` (muted bg).
- **Status badges**: `emerald` for success/published, `amber` for draft, `red` for failed, blue for running.
- **Inputs**: `bg-background` or `bg-muted`, `rounded-md`, no heavy shadows.

### Animation Approach
- Landing page uses GSAP with ScrollTrigger for scroll-reveal animations.
- App pages use minimal, purposeful motion only (no bouncy entrances).
- React Flow canvas nodes use CSS transitions for selection states.

## Security & Configuration Tips
- Never commit secrets. Keep runtime credentials in `metis-api/.env`.
- Treat `SUPABASE_SERVICE_ROLE_KEY` and API keys as sensitive.
- Validate auth-sensitive changes in `src/plugins/auth.plugin.ts` with tests before merge.
