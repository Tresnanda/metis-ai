# Migration Order

Apply these migrations in exact timestamp order:

1. `20260407000000_initial_schema.sql` - base org/project/auth tables, enums, and shared indexes.
2. `20260407000001_phase3_kb_and_memory.sql` - knowledge-base and memory tables that depend on the base schema.
3. `20260407000002_user_auth.sql` - user/auth linkage on top of the base org model.
4. `20260408000001_mcp_connections.sql` - MCP connection storage after project identity exists.
5. `20260408000002_compaction_threshold.sql` - compaction configuration that assumes the memory tables already exist.
6. `20260409000001_org_invites.sql` - invite flow built on org membership tables.
7. `20260409000002_agent_output_mode.sql` - agent output mode flags layered onto existing agent records.
8. `20260409000003_agent_triggers.sql` - trigger metadata after agents and orgs are present.
9. `20260410000001_tool_runs.sql` - tool run history after trigger and agent records exist.
10. `20260420000001_run_usage_tracking.sql` - usage accounting last, because it references prior run records.

Rollback rule: drop or revert only the latest migration first; do not reorder or skip versions when rebuilding a fresh database.
