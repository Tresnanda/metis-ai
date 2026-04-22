# Source Backend Manifest

- Source repo: `/mnt/c/Users/Bagus/Documents/Nnada_Work/beme-ai-provider`
- Frozen revision: `df0e4c52610bc8c04f39499032da2226e37626df`
- Snapshot date: `2026-04-22`
- Scope: backend runtime only, covering `forge-api`, `forge-python-executor`, `supabase/migrations`, and `docker-compose.yml`.
- Provenance: file inventory was captured from the source tree with `rg --files` and ordered with `sort` before hashing.
- Purpose: establish a stable baseline for the Metis backend parity recreation tasks.

## Task Slice A Coverage

This manifest supports the first recreation slice:

1. Freeze the source backend revision and file inventory.
2. Scaffold the Metis backend runtime metadata and compose wiring.
3. Recreate database migrations in timestamp order.
4. Recreate the API bootstrap, config, auth plugin, and DB client.

