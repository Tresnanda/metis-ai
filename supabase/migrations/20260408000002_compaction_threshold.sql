-- Update column default for new agents
alter table agents
alter column memory_config set default '{"recent_window": 20, "compaction_threshold": 50, "summary_model": "anthropic/claude-haiku-4-5", "kb_retrieval_enabled": false}';

-- Rename key in existing rows that still use summary_threshold
update agents
set memory_config = (memory_config - 'summary_threshold')
  || jsonb_build_object('compaction_threshold', coalesce((memory_config->>'summary_threshold')::int, 50))
where memory_config ? 'summary_threshold';
