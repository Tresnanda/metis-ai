# Metis Backend 1:1 Recreation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recreate the backend of `beme-ai-provider` inside `metis` with behavior parity (API contracts, orchestration loop, tool execution, queue/worker behavior, memory/KB logic, and MCP server).

**Architecture:** Build `metis` as a source-compatible clone of the backend logic: `metis-api` (Fastify/TypeScript), `metis-python-executor` (FastAPI sidecar), and `supabase/migrations`. Implementation is phased to minimize drift: freeze source baseline, copy by bounded module slices, then prove parity with tests plus endpoint-level smoke checks.

**Tech Stack:** Node.js 20, TypeScript ESM, Fastify v4, BullMQ + Redis, Supabase (Postgres + pgvector), OpenRouter, Deno subprocess, Python FastAPI, Vitest.

---

## Scope and Assumptions

- Source of truth backend code: `/mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider`.
- Target repo: `/mnt/c/Users/Bagus/Documents/Project_Nanda/metis`.
- This plan covers backend only (API, workers, migrations, sidecars, tests, compose wiring).
- Frontend is intentionally deferred until backend parity is complete.

---

## Canonical Backend File Inventory (must be recreated)

### `metis-api` core
- `metis-api/package.json`, `tsconfig.json`, `vitest.config.ts`, `Dockerfile`
- `metis-api/src/index.ts`, `config.ts`, `types.ts`, `db/client.ts`
- `metis-api/src/plugins/*`
- `metis-api/src/queue/*`
- `metis-api/src/routes/compat/*`, `metis-api/src/routes/v1/*`, `metis-api/src/routes/mcp.route.ts`
- `metis-api/src/modules/orchestrator/*`
- `metis-api/src/modules/memory/*`
- `metis-api/src/modules/tool-runner/*` and `steps/*`
- `metis-api/src/modules/kb/*` and `ingest/*`
- `metis-api/src/modules/mcp-server/*`
- `metis-api/src/modules/secrets/*`
- `metis-api/src/modules/pricing/*`
- Existing `*.test.ts` files in `metis-api/src/**`

### Runtime sidecar and infra
- `metis-python-executor/*`
- `supabase/migrations/*.sql`
- root `docker-compose.yml`

---

### Task 1: Freeze Source Baseline and Create Parity Manifest

**Files:**
- Create: `docs/parity/source-backend-manifest.md`
- Create: `docs/parity/source-backend-checksums.txt`

- [ ] **Step 1: Capture source git revision and backend tree snapshot**

```bash
cd /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider
git rev-parse HEAD > /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/docs/parity/source-backend-revision.txt
```

- [ ] **Step 2: Export backend file list from source**

```bash
cd /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider
{
  rg --files forge-api
  rg --files forge-python-executor
  rg --files supabase/migrations
  echo docker-compose.yml
} | sort > /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/docs/parity/source-backend-files.txt
```

- [ ] **Step 3: Export checksums for all backend files**

```bash
cd /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider
sha256sum $(cat /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/docs/parity/source-backend-files.txt) \
  > /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/docs/parity/source-backend-checksums.txt
```

- [ ] **Step 4: Write manifest note linking design spec to frozen revision**

```markdown
# Source Backend Manifest

- Source repo: `beme-ai-provider`
- Frozen revision: `<commit-sha from source-backend-revision.txt>`
- Derived from spec: `2026-04-22-metis-recreation-design.md`
- Backend parity contract: runtime behavior and API-contract parity with explicit namespace migration (`forge-*` -> `metis-*`) documented in `docs/parity/intentional-diffs.md`.
```

- [ ] **Step 5: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add docs/parity
git commit -m "chore: freeze backend source baseline for parity recreation"
```

---

### Task 2: Scaffold Backend Directories in Metis

**Files:**
- Create: `metis-api/` tree
- Create: `metis-python-executor/` tree
- Create: `supabase/migrations/` tree

- [ ] **Step 1: Create top-level backend directories**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
mkdir -p metis-api metis-python-executor supabase/migrations
```

- [ ] **Step 2: Copy package/runtime metadata first**

```bash
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/package.json metis-api/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/package-lock.json metis-api/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/tsconfig.json metis-api/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/vitest.config.ts metis-api/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/Dockerfile metis-api/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/docker-compose.yml ./
```

- [ ] **Step 3: Install API deps and validate lockfile integrity**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npm ci
npm run build || true
```

Expected: dependencies install cleanly; initial build may fail before source copy is complete.

- [ ] **Step 4: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api docker-compose.yml
git commit -m "chore: scaffold metis backend runtime and dependency metadata"
```

---

### Task 3: Recreate Database Layer and Migrations

**Files:**
- Create: `supabase/migrations/20260407000000_initial_schema.sql`
- Create: `supabase/migrations/20260407000001_phase3_kb_and_memory.sql`
- Create: `supabase/migrations/20260407000002_user_auth.sql`
- Create: `supabase/migrations/20260408000001_mcp_connections.sql`
- Create: `supabase/migrations/20260408000002_compaction_threshold.sql`
- Create: `supabase/migrations/20260409000001_org_invites.sql`
- Create: `supabase/migrations/20260409000002_agent_output_mode.sql`
- Create: `supabase/migrations/20260409000003_agent_triggers.sql`
- Create: `supabase/migrations/20260410000001_tool_runs.sql`
- Create: `supabase/migrations/20260420000001_run_usage_tracking.sql`

- [ ] **Step 1: Copy migration files in exact timestamp order**

```bash
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/supabase/migrations/*.sql \
  /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/supabase/migrations/
```

- [ ] **Step 2: Verify migration list parity**

```bash
diff -u \
  <(ls -1 /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/supabase/migrations | sort) \
  <(ls -1 /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/supabase/migrations | sort)
```

Expected: no diff.

- [ ] **Step 3: Add migration execution notes for local/staging**

Create `docs/parity/migration-order.md` with exact apply order and rollback strategy per migration.

- [ ] **Step 4: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add supabase/migrations docs/parity/migration-order.md
git commit -m "feat(db): add source-compatible schema migrations for metis"
```

---

### Task 4: Recreate API Bootstrapping, Config, Plugins, DB Client

**Files:**
- Create: `metis-api/src/index.ts`, `config.ts`, `config.test.ts`, `types.ts`
- Create: `metis-api/src/db/client.ts`
- Create: `metis-api/src/plugins/auth.plugin.ts`, `auth.plugin.test.ts`, `error-handler.plugin.ts`

- [ ] **Step 1: Copy bootstrapping and foundational files**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
mkdir -p metis-api/src/{db,plugins}
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/index.ts metis-api/src/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/config.ts metis-api/src/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/config.test.ts metis-api/src/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/types.ts metis-api/src/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/db/client.ts metis-api/src/db/
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/plugins/* metis-api/src/plugins/
```

- [ ] **Step 2: Run targeted foundational tests**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npx vitest run src/config.test.ts src/plugins/auth.plugin.test.ts
```

Expected: all tests pass.

- [ ] **Step 3: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api/src/index.ts metis-api/src/config.ts metis-api/src/config.test.ts metis-api/src/types.ts metis-api/src/db metis-api/src/plugins
git commit -m "feat(api): recreate bootstrap, config, auth plugin, and db client"
```

---

### Task 5: Recreate Queue/Worker Execution Layer

**Files:**
- Create: `metis-api/src/queue/connection.ts`
- Create: `metis-api/src/queue/agent-run.queue.ts`
- Create: `metis-api/src/queue/agent-run.worker.ts`
- Create: `metis-api/src/queue/agent-run.worker.test.ts`
- Create: `metis-api/src/queue/trigger-schedule.queue.ts`
- Create: `metis-api/src/queue/trigger-schedule.worker.ts`

- [ ] **Step 1: Copy queue and worker files**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
mkdir -p metis-api/src/queue
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/queue/* metis-api/src/queue/
```

- [ ] **Step 2: Run queue-focused tests**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npx vitest run src/queue/agent-run.worker.test.ts
```

Expected: pass.

- [ ] **Step 3: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api/src/queue
git commit -m "feat(queue): recreate bullmq queues and workers"
```

---

### Task 6: Recreate Core Domain Modules (orchestrator, memory, tool-runner, KB, MCP, secrets, pricing)

**Files:**
- Create: all files under `metis-api/src/modules/**` from source

- [ ] **Step 1: Copy complete modules directory in one atomic step**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
mkdir -p metis-api/src/modules
cp -R /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/modules/. metis-api/src/modules/
```

- [ ] **Step 2: Verify critical files exist (hard gate)**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
for f in \
  metis-api/src/modules/orchestrator/orchestrator.ts \
  metis-api/src/modules/memory/memory.service.ts \
  metis-api/src/modules/tool-runner/tool-runner.ts \
  metis-api/src/modules/tool-runner/steps/code.step.ts \
  metis-api/src/modules/kb/ingest/ingest.service.ts \
  metis-api/src/modules/mcp-server/mcp.handler.ts \
  metis-api/src/modules/pricing/pricing.ts \
  metis-api/src/modules/secrets/secrets.service.ts; do
  test -f "$f" || (echo "missing $f" && exit 1)
done
```

Expected: no missing files.

- [ ] **Step 3: Run module-level test packs**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npx vitest run src/modules/orchestrator src/modules/memory src/modules/tool-runner src/modules/kb src/modules/mcp-server src/modules/pricing src/modules/secrets
```

Expected: pass.

- [ ] **Step 4: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api/src/modules
git commit -m "feat(core): recreate orchestration, memory, tool pipeline, kb, mcp, pricing, and secrets modules"
```

---

### Task 7: Recreate API Route Surface (compat, v1, mcp)

**Files:**
- Create: all files under `metis-api/src/routes/**` from source

- [ ] **Step 1: Copy all route files**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
mkdir -p metis-api/src/routes
cp -R /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/routes/. metis-api/src/routes/
```

- [ ] **Step 2: Run route-level tests**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npx vitest run src/routes/compat src/routes/v1
```

Expected: pass.

- [ ] **Step 3: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api/src/routes
git commit -m "feat(api): recreate compat, v1, and mcp route layer"
```

---

### Task 8: Recreate Executors and Python Sidecar

**Files:**
- Create: `metis-api/src/executor/deno.executor.ts`, `deno.executor.test.ts`, `python.executor.ts`, `python.executor.test.ts`
- Create: `metis-python-executor/main.py`, `runner.py`, `requirements.txt`, `Dockerfile`

- [ ] **Step 1: Copy executor files in API and sidecar service**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
mkdir -p metis-api/src/executor
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/src/executor/* metis-api/src/executor/
cp -R /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-python-executor/. metis-python-executor/
```

- [ ] **Step 2: Run executor-focused tests**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npx vitest run src/executor
```

Expected: pass.

- [ ] **Step 3: Validate sidecar health endpoint locally (containerized)**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
docker compose up -d metis-python-executor
curl http://localhost:8001/health || true
```

Expected: health response once port/network is exposed in local compose profile.

- [ ] **Step 4: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api/src/executor metis-python-executor
git commit -m "feat(execution): recreate deno/python executors and python sidecar"
```

---

### Task 9: Recreate Supporting Scripts and Seed Assets

**Files:**
- Create: `metis-api/scripts/seed-beme-agents.ts`

- [ ] **Step 1: Copy scripts directory**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
mkdir -p metis-api/scripts
cp /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api/scripts/* metis-api/scripts/
```

- [ ] **Step 2: Validate script type-check/build compatibility**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npm run build
```

Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api/scripts
git commit -m "chore(api): recreate backend helper scripts"
```

---

### Task 10: Namespace Migration Pass (`forge-*` -> `metis-*`)

**Files:**
- Modify: all files under `metis-api/**`
- Modify: `docker-compose.yml`
- Modify: `metis-python-executor/**` (service labels and docs strings only)
- Create: `docs/parity/rename-map.md`

- [ ] **Step 1: Create authoritative rename map**

Create `docs/parity/rename-map.md`:

```markdown
| Old Namespace | New Namespace | Scope |
|---|---|---|
| forge-api | metis-api | directories, package names, logs, docs |
| forge-python-executor | metis-python-executor | directories, docker services |
| the-forge-* | the-metis-* | container names |
| FORGE_* | METIS_* | env vars and config names |
| forge_mcp_ | metis_mcp_ | generated connection key prefix |
| forge_get_* | metis_get_* | MCP tool IDs |
```

- [ ] **Step 2: Apply code-level namespace replacements in target repo**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
rg -l --hidden --glob 'metis-api/**' --glob 'metis-python-executor/**' --glob 'docker-compose.yml' 'forge|FORGE|the-forge' \
  | xargs -r sed -i \
    -e 's/forge-api/metis-api/g' \
    -e 's/forge-python-executor/metis-python-executor/g' \
    -e 's/the-forge/the-metis/g' \
    -e 's/FORGE_/METIS_/g' \
    -e 's/forge_mcp_/metis_mcp_/g' \
    -e 's/forge_get_/metis_get_/g'
```

- [ ] **Step 3: Preserve source-of-truth references**

Only source-copy commands and docs under `docs/parity/*` may contain `forge-*` references to the legacy source path. Runtime code in `metis-api/**`, `metis-python-executor/**`, and `docker-compose.yml` must not.

- [ ] **Step 4: Hard verification for remaining legacy namespace in target runtime files**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
rg -n 'forge|FORGE|the-forge' metis-api metis-python-executor docker-compose.yml
```

Expected: no matches.

- [ ] **Step 5: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add metis-api metis-python-executor docker-compose.yml docs/parity/rename-map.md
git commit -m "refactor: migrate backend namespace from forge to metis"
```

---

### Task 11: Full Test and Build Verification Gate

**Files:**
- Modify: `docs/parity/verification-log.md`

- [ ] **Step 1: Execute full backend test suite**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npx vitest run
```

Expected: same pass/fail status as source at frozen revision.

- [ ] **Step 2: Compare test count and failing test names against source**

```bash
cd /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api
npx vitest run --reporter=verbose > /tmp/source-vitest.txt

cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npx vitest run --reporter=verbose > /tmp/metis-vitest.txt

diff -u /tmp/source-vitest.txt /tmp/metis-vitest.txt || true
```

- [ ] **Step 3: Run production build for API**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api
npm run build
```

Expected: `dist/**` created without TS errors.

- [ ] **Step 4: Write verification log (include command outputs + timestamps)**

Create/update `docs/parity/verification-log.md` with exact command transcript summaries.

- [ ] **Step 5: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add docs/parity/verification-log.md
git commit -m "test: record full backend parity verification results"
```

---

### Task 12: Semantic Parity Audit and Intentional Drift Record

**Files:**
- Create: `docs/parity/intentional-diffs.md`
- Create: `docs/parity/parity-audit.txt`

- [ ] **Step 1: Record semantic diff between source legacy backend and metis backend**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
diff -ru \
  /mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api \
  /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api \
  > docs/parity/parity-audit.txt || true
```

- [ ] **Step 2: Categorize differences into namespace-only vs behavioral**

Use this table in `docs/parity/intentional-diffs.md`:

```markdown
| File | Diff Type | Reason | Runtime Risk | Action |
|---|---|---|---|---|
| <path> | <namespace-only/behavioral/config> | <why> | <low/med/high> | <keep/fix> |
```

- [ ] **Step 3: Hard gate**

Only proceed if all runtime-critical diffs are `namespace-only` or explicitly approved in `intentional-diffs.md`.

- [ ] **Step 4: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add docs/parity/parity-audit.txt docs/parity/intentional-diffs.md
git commit -m "chore: complete backend parity audit and intentional drift register"
```

---

### Task 13: End-to-End Runtime Smoke Validation

**Files:**
- Modify: `docs/parity/runtime-smoke.md`

- [ ] **Step 1: Start backend stack**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
docker compose up -d metis-redis metis-python-executor metis-api
```

- [ ] **Step 2: Validate health + auth middleware + route registration**

```bash
curl -s http://localhost:3010/health
curl -i -s http://localhost:3010/api/v1/runs
```

Expected: `/health` returns OK; protected route rejects unauthorized requests correctly.

- [ ] **Step 3: Validate OpenAI-compatible endpoint wiring**

```bash
curl -i -s -X POST http://localhost:3010/api/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer <project_api_key>' \
  -d '{"model":"test-agent","messages":[{"role":"user","content":"ping"}]}'
```

Expected: response shape matches source behavior (success or expected validation error path).

- [ ] **Step 4: Validate MCP endpoint is reachable and authenticated**

```bash
curl -i -s http://localhost:3010/mcp
curl -i -s -X POST http://localhost:3010/mcp -H 'Content-Type: application/json' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Expected: manifest + auth/error behavior matches source.

- [ ] **Step 5: Write runtime smoke report**

Record request/response excerpts in `docs/parity/runtime-smoke.md`.

- [ ] **Step 6: Commit**

```bash
cd /mnt/c/Users/Bagus/Documents/Project_Nanda/metis
git add docs/parity/runtime-smoke.md
git commit -m "test: add end-to-end runtime smoke validation for metis backend"
```

---

## Execution Order Recommendation

1. Task 1-4 (foundational setup)
2. Task 5-8 (behavioral modules + sidecars)
3. Task 9-13 (hard verification and runtime validation)

This order preserves a runnable state and catches drift early.

---

## Spec Coverage Self-Review

- Multi-tenant architecture and Supabase persistence: covered by Task 3 + copied route/module logic.
- Orchestrator think-act-observe loop + validation: covered by Task 6 (orchestrator + output validator).
- Tool runner step coverage (`LLM/API/CODE/KB/MCP/TRANSFORM/LOOP/CONDITION`): covered by Task 6.
- OpenAI-compatible API + management API + MCP server: covered by Task 7 and Task 13 smoke checks.
- Deno/Python execution sidecars: covered by Task 8.
- BullMQ workers/background reasoning: covered by Task 5.
- Usage/cost tracking and trigger features present in source backend: covered by Task 3 + Task 6 copy parity.

No uncovered backend requirement from `2026-04-22-metis-recreation-design.md` remains.

---

Plan complete and saved to `docs/superpowers/plans/2026-04-22-metis-backend-1to1-recreation.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
