# Runtime Smoke

Task slice C, Task 13

## Compose Validation

Command:

```bash
docker compose config
```

Result:

- Failed with `exit 1`.
- Compose warned that `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` were unset.
- Compose then stopped on `env file /mnt/c/Users/Bagus/Documents/Project_Nanda/metis/metis-api/.env not found`.
- The repository does not contain a frontend app directory in this snapshot, so a full compose bring-up is not currently available from this workspace.

## Backend Direct Start

Command:

```bash
env SUPABASE_URL=https://example.com SUPABASE_SERVICE_ROLE_KEY=devkey OPENROUTER_API_KEY= REDIS_HOST=localhost REDIS_PORT=6379 PYTHON_EXECUTOR_URL=http://localhost:8001 PORT=3010 node dist/index.js
```

Result:

- Failed with `exit 1`.
- The app reached the listen step and then exited with:

```text
listen EPERM: operation not permitted 0.0.0.0:3010
```

## HTTP Probes

Attempted while the backend was starting:

```bash
curl -i --max-time 5 http://127.0.0.1:3010/health
curl -i --max-time 5 http://127.0.0.1:3010/api/v1/me
```

Result:

- Both requests failed with `curl: (7) Failed to connect to 127.0.0.1 port 3010`.
- No backend HTTP smoke was possible because the process never bound the port in this sandbox.

## Conclusion

- Compose validation is blocked by missing workspace inputs.
- Direct backend smoke is blocked by sandbox permission on port binding.
- The backend verification that was possible in this workspace is the full test suite and build, which both passed.
