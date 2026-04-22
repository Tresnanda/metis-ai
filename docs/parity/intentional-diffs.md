# Intentional Diffs

Source baseline: `/mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider/forge-api`

Target tree: `/mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api`

Raw audit captured in [`parity-audit.txt`](./parity-audit.txt).

## Categories

| Category | Representative paths | What changed | Notes |
|---|---|---|---|
| Namespace-only | `package.json`, `Dockerfile`, `src/config.ts`, `src/plugins/auth.plugin.ts`, `src/routes/v1/mcp-connections.route.ts`, `src/modules/mcp-server/mcp.handler.ts` | Source-facing names were rewritten from `forge-*` to `metis-*`, including package name, container user names, default Python executor URL, MCP tool names, and connection key prefixes. | This is expected rename work and does not indicate a behavior change by itself. |
| Behavioral | `src/modules/mcp-server/mcp.handler.ts`, `src/queue/agent-run.worker.ts`, `src/queue/trigger-schedule.worker.ts`, `src/modules/pricing/pricing.ts`, `src/routes/v1/invites.route.ts`, `src/routes/v1/tool-runs.route.ts`, `src/routes/v1/triggers.route.ts`, `src/routes/v1/webhooks.route.ts` | Metis includes the rewritten MCP surface, queue workers, pricing logic, and route set used by the recreated backend. | These are the product-level differences that matter for parity and should be reviewed as functional changes, not cosmetic renames. |
| Config | `docker-compose.yml`, `.gitignore`, `package-lock.json`, `.dockerignore`, `.env.example` | Compose and packaging metadata reflect the metis service names, local execution wiring, and repo-specific environment layout. | Some source-only files such as `.dockerignore` and `.env.example` remain source-specific artifacts, while metis uses its own compose/runtime conventions. |
| Build artifacts | `dist/**`, `node_modules/**` | The tree diff also includes generated output and installed dependencies. | These are not semantic source differences and should be ignored for parity decisions. |

## Known Inherited Source Behaviors

- The source Vitest run in the current workspace fails before test execution because Rollup cannot load `@rollup/rollup-linux-x64-gnu`.
- That source failure is an environment/dependency issue in the source tree, not evidence of a metis regression.
- The metis Vitest suite completed successfully in this workspace with 35 passing files and 193 passing tests.

## Regression Check

- No backend regression was observed in the verification gates for this task slice.
- The remaining blockers are environmental: missing `metis-api/.env`, missing `metis-ui` in the compose stack, and sandbox port-binding restrictions during direct startup.
