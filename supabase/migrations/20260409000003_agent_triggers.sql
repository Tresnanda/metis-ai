-- Agent triggers: webhook and scheduled triggers for agents
CREATE TABLE agent_triggers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  project_id UUID NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('webhook', 'schedule')),
  name TEXT NOT NULL DEFAULT 'Untitled trigger',
  enabled BOOLEAN NOT NULL DEFAULT true,
  config JSONB NOT NULL DEFAULT '{}',
  webhook_token TEXT UNIQUE,
  callback_url TEXT,
  message_template TEXT,
  last_fired_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_agent_triggers_agent ON agent_triggers(agent_id);
CREATE INDEX idx_agent_triggers_webhook_token ON agent_triggers(webhook_token);

-- Track which trigger created a run
ALTER TABLE agent_runs ADD COLUMN IF NOT EXISTS trigger_id UUID REFERENCES agent_triggers(id) ON DELETE SET NULL;
