import { getDb } from '../../db/client.js'
import { shapeRun } from '../pricing/run-shape.js'
import { aggregateAgentUsage, assertAgentInProject, queryAgentUsageRows } from '../pricing/agent-usage.js'

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3010'

interface JsonRpcRequest {
  jsonrpc: '2.0'
  id: string | number
  method: string
  params: Record<string, unknown>
}

interface JsonRpcResponse {
  jsonrpc: '2.0'
  id: string | number
  result?: unknown
  error?: { code: number; message: string }
}

function ok(id: string | number, data: unknown): JsonRpcResponse {
  return { jsonrpc: '2.0', id, result: data }
}

function err(id: string | number, code: number, message: string): JsonRpcResponse {
  return { jsonrpc: '2.0', id, error: { code, message } }
}

function textContent(data: unknown): { content: Array<{ type: 'text'; text: string }> } {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
}

// ── Shared sub-schemas ────────────────────────────────────────────────────────

/**
 * JSON Schema for a single tool step. Used in metis_create_tool / metis_update_tool.
 *
 * Interpolation syntax: use {{steps.stepName.field}}, {{params.field}}, {{secrets.SECRET_NAME}}
 * anywhere in string values. Bare {{field}} also works as alias for {{params.field}}.
 *
 * Step types and their required config shapes:
 *
 * LLM_STEP  — call an LLM via OpenRouter
 *   config: { model?: string, system_prompt?: string, prompt?: string, temperature?: number }
 *   Omit `prompt` to pass the full conversation history. Set `prompt` for a standalone one-shot call.
 *   Model examples: "openai/gpt-4o", "anthropic/claude-sonnet-4-5", "google/gemini-2.0-flash-001"
 *   Output: { content: string, model: string, usage: { prompt_tokens, completion_tokens } }
 *
 * API_STEP  — HTTP request
 *   config: { url: string, method: "GET"|"POST"|"PUT"|"PATCH"|"DELETE", headers?: object, body?: any }
 *   All string values support interpolation. body is JSON-serialised automatically.
 *   Output: { status: number, data: any }
 *
 * CODE_STEP  — run JS (Deno) or Python in a sandbox
 *   config: { language: "js"|"python", code: string, secrets: string[] }
 *   Previous step outputs are available as `inputs` object. Secrets listed in `secrets[]` are injected.
 *   JS: export default function(inputs, secrets) { return result }
 *   Python: def main(inputs, secrets): return result
 *   Output: whatever the function returns
 *
 * KB_STEP  — semantic search a knowledge base
 *   config: { kb_id: string, query: string, top_k?: number }
 *   Output: { chunks: Array<{ content, score, metadata }> }
 *
 * MCP_STEP  — call a tool on an external MCP server
 *   config: { server_url: string, auth?: string, tool_name: string, params: object }
 *   auth is sent as Bearer token. params values support interpolation.
 *   Output: { content: string, raw: any }
 *
 * TRANSFORM_STEP  — reshape data with interpolation, no LLM call
 *   config: { output: object }   — every value supports {{...}} interpolation
 *   Output: the resolved object
 *
 * LOOP_STEP  — iterate over an array, running sub-steps for each item
 *   config: { array: string, steps: Step[] }
 *   `array` is an interpolation path, e.g. "{{steps.fetch.data.items}}"
 *   Each iteration exposes the current item as `{{item}}`. Sub-steps are the same Step shape.
 *   Output: array of per-iteration step output objects
 *
 * CONDITION_STEP  — branch based on a condition
 *   config: { mode: "simple"|"advanced", expression?: string, js_expression?: string,
 *             true_steps: Step[], false_steps: Step[] }
 *   simple mode: expression is interpolated and truthy-checked
 *   advanced mode: js_expression is eval'd as JS (has access to steps/params/secrets)
 */
const STEP_SCHEMA = {
  type: 'object',
  description: 'A single tool step. `name` must be unique within the tool (used to reference output via {{steps.name.*}}). `type` determines the executor. `config` shape depends on type — see tool description.',
  properties: {
    name: { type: 'string', description: 'Unique step identifier within this tool, e.g. "fetch_data" or "summarise"' },
    type: {
      type: 'string',
      enum: ['LLM_STEP', 'API_STEP', 'CODE_STEP', 'KB_STEP', 'MCP_STEP', 'TRANSFORM_STEP', 'LOOP_STEP', 'CONDITION_STEP'],
    },
    config: {
      type: 'object',
      description: 'Step-specific configuration. Shape varies by type — see parent tool description for full reference.',
    },
  },
  required: ['name', 'type', 'config'],
}

// ── Tool definitions ──────────────────────────────────────────────────────────

export const MCP_TOOLS = [
  // ── Agents ──────────────────────────────────────────────────────────────────
  {
    name: 'metis_list_agents',
    description: 'List all agents in the project. Returns id, name, model, published status, and created_at for each agent.',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'metis_get_agent',
    description: 'Get full detail for a single agent including instructions, params_schema, memory_config, and attached tool list.',
    inputSchema: { type: 'object', properties: { agent_id: { type: 'string' } }, required: ['agent_id'] },
  },
  {
    name: 'metis_create_agent',
    description: `Create a new agent. Required: name. All other fields are optional with sensible defaults.

Key fields:
- instructions: system prompt for the agent. Supports {{params.field}} interpolation for dynamic values. Describe the agent's persona, goal, and behaviour clearly.
- model: OpenRouter model string, e.g. "openai/gpt-4o", "anthropic/claude-sonnet-4-5", "google/gemini-2.0-flash-001", "meta-llama/llama-3.3-70b-instruct". Defaults to "openai/gpt-4o".
- temperature: 0.0–2.0, default 0.7
- max_iterations: max tool-call loops before the agent stops, default 10
- action_behaviour: "always-ask" (ask user before each tool call) | "never-ask" (auto-execute all tools). Default "never-ask".
- output_mode: "text" (default, raw string output) | "json" (LLM must return valid JSON, stored as object)
- output_schema: JSON Schema object describing expected output shape when output_mode is "json"
- params_schema: JSON Schema object for params the agent accepts (auto-detected from {{params.*}} in instructions, but can be set manually)
- memory_config: { compaction_threshold: number (default 50), recent_window: number (default 10), summary_model: string, kb_retrieval_enabled: boolean, kb_ids?: string[] }`,
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Display name for the agent' },
        instructions: { type: 'string', description: 'System prompt. Supports {{params.field}} interpolation.' },
        model: { type: 'string', description: 'OpenRouter model ID, e.g. "openai/gpt-4o" or "anthropic/claude-sonnet-4-5"' },
        temperature: { type: 'number', description: '0.0–2.0, default 0.7' },
        max_iterations: { type: 'number', description: 'Max tool-call loops, default 10' },
        action_behaviour: { type: 'string', enum: ['always-ask', 'never-ask'], description: 'Whether to auto-execute tools. Default "never-ask".' },
        output_mode: { type: 'string', enum: ['text', 'json'], description: '"text" for plain string output, "json" to parse LLM output as JSON object. Default "text".' },
        output_schema: { type: 'object', description: 'JSON Schema for the output when output_mode is "json"' },
        params_schema: { type: 'object', description: 'JSON Schema for runtime params this agent accepts' },
        memory_config: {
          type: 'object',
          description: 'Memory settings',
          properties: {
            compaction_threshold: { type: 'number', description: 'Messages per epoch before compaction, default 50' },
            recent_window: { type: 'number', description: 'Recent messages always kept verbatim, default 10' },
            summary_model: { type: 'string', description: 'Model used for compaction summaries' },
            kb_retrieval_enabled: { type: 'boolean', description: 'Enable semantic memory retrieval from KBs' },
            kb_ids: { type: 'array', items: { type: 'string' }, description: 'KB IDs to search during retrieval' },
          },
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'metis_update_agent',
    description: 'Update an existing agent. Only provided fields are changed. Accepts the same fields as metis_create_agent plus agent_id.',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string' },
        name: { type: 'string' },
        instructions: { type: 'string' },
        model: { type: 'string' },
        temperature: { type: 'number' },
        max_iterations: { type: 'number' },
        action_behaviour: { type: 'string', enum: ['always-ask', 'never-ask'] },
        output_mode: { type: 'string', enum: ['text', 'json'] },
        output_schema: { type: 'object' },
        params_schema: { type: 'object' },
        memory_config: { type: 'object' },
        published: { type: 'boolean' },
      },
      required: ['agent_id'],
    },
  },
  {
    name: 'metis_delete_agent',
    description: 'Permanently delete an agent and all its runs.',
    inputSchema: { type: 'object', properties: { agent_id: { type: 'string' } }, required: ['agent_id'] },
  },
  {
    name: 'metis_publish_agent',
    description: 'Mark an agent as published (production-ready). Published agents are available via the OpenAI-compatible chat completions endpoint.',
    inputSchema: { type: 'object', properties: { agent_id: { type: 'string' } }, required: ['agent_id'] },
  },
  {
    name: 'metis_unpublish_agent',
    description: 'Unpublish an agent, removing it from production access.',
    inputSchema: { type: 'object', properties: { agent_id: { type: 'string' } }, required: ['agent_id'] },
  },
  {
    name: 'metis_list_runs',
    description: 'List agent runs ordered by most recent. Optionally filter by agent_id. Returns id, status, started_at, completed_at.',
    inputSchema: { type: 'object', properties: { agent_id: { type: 'string', description: 'Optional: filter runs by agent' } }, required: [] },
  },
  {
    name: 'metis_get_run',
    description: 'Get a single run with its full execution trace (step inputs/outputs, durations, timestamps).',
    inputSchema: { type: 'object', properties: { run_id: { type: 'string' } }, required: ['run_id'] },
  },
  {
    name: 'metis_get_agent_usage',
    description: 'Aggregate token usage and cost for a single agent over an optional date range. Returns totals + by-day breakdown.',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string', description: 'UUID of the agent.' },
        from: { type: 'string', description: 'ISO date (inclusive). Optional.' },
        to: { type: 'string', description: 'ISO date (inclusive). Optional.' },
      },
      required: ['agent_id'],
    },
  },

  // ── Agent-Tool wiring ────────────────────────────────────────────────────────
  {
    name: 'metis_list_agent_tools',
    description: 'List all tools currently attached to an agent, including auto_execute setting and execution_order.',
    inputSchema: { type: 'object', properties: { agent_id: { type: 'string' } }, required: ['agent_id'] },
  },
  {
    name: 'metis_attach_tool_to_agent',
    description: `Attach an existing tool to an agent so the agent can call it during runs.

- auto_execute: if true the agent calls the tool automatically without asking the user (recommended for most cases). Default false.
- default_params: pre-filled param values passed to the tool on every call (can be overridden at runtime).
- execution_order: integer controlling display order in the UI. Lower = first. Default 0.

Workflow: metis_create_tool → metis_attach_tool_to_agent → done.`,
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string' },
        tool_id: { type: 'string' },
        auto_execute: { type: 'boolean', description: 'Auto-execute without user confirmation. Default false.' },
        default_params: { type: 'object', description: 'Default param values for this tool when called by this agent' },
        execution_order: { type: 'number', description: 'Display order in the UI. Default 0.' },
      },
      required: ['agent_id', 'tool_id'],
    },
  },
  {
    name: 'metis_detach_tool_from_agent',
    description: 'Remove a tool from an agent. The tool itself is not deleted, only the association.',
    inputSchema: {
      type: 'object',
      properties: {
        agent_id: { type: 'string' },
        tool_id: { type: 'string' },
      },
      required: ['agent_id', 'tool_id'],
    },
  },

  // ── Tools ────────────────────────────────────────────────────────────────────
  {
    name: 'metis_list_tools',
    description: 'List all tools in the project. Returns id, name, description, and step count.',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'metis_get_tool',
    description: 'Get full detail for a single tool including all steps and their configs.',
    inputSchema: { type: 'object', properties: { tool_id: { type: 'string' } }, required: ['tool_id'] },
  },
  {
    name: 'metis_create_tool',
    description: `Create a new tool. Tools are multi-step pipelines that agents can invoke.

STEP TYPES AND CONFIGS — use the \`steps\` array to define the pipeline:

**LLM_STEP** — call an LLM
  config: { model?: string, system_prompt?: string, prompt?: string, temperature?: number }
  Set \`prompt\` for a one-shot call; omit to use the full conversation history.
  Output: { content: string, model: string, usage: {...} }

**API_STEP** — HTTP request
  config: { url: string, method: "GET"|"POST"|"PUT"|"PATCH"|"DELETE", headers?: object, body?: any }
  Output: { status: number, data: any }

**CODE_STEP** — sandboxed JS (Deno) or Python
  config: { language: "js"|"python", code: string, secrets: string[] }
  JS:     export default function(inputs, secrets) { return result }
  Python: def main(inputs, secrets): return result
  Previous step outputs arrive as \`inputs\` object.
  Output: whatever the function returns

**KB_STEP** — semantic search a knowledge base
  config: { kb_id: string, query: string, top_k?: number }
  Output: { chunks: Array<{ content, score, metadata }> }

**MCP_STEP** — call a tool on an external MCP server
  config: { server_url: string, auth?: string, tool_name: string, params: object }
  Output: { content: string, raw: any }

**TRANSFORM_STEP** — reshape data, no LLM
  config: { output: object }  — values support {{...}} interpolation
  Output: the resolved output object

**LOOP_STEP** — iterate an array
  config: { array: "{{steps.stepName.field}}", steps: Step[] }
  Use {{item}} inside sub-steps to reference the current element.
  Output: array of per-iteration results

**CONDITION_STEP** — branch
  config: { mode: "simple"|"advanced", expression?: string, js_expression?: string, true_steps: Step[], false_steps: Step[] }

INTERPOLATION — use anywhere in string values:
  {{steps.stepName}}            — entire output of a previous step
  {{steps.stepName.field}}      — specific field from a step's output
  {{params.fieldName}}          — runtime param passed to the tool
  {{secrets.SECRET_NAME}}       — project secret (never logged)
  {{item}}                      — current loop item (inside LOOP_STEP)

input_schema / output_schema are JSON Schema objects describing the tool's interface.`,
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Tool display name' },
        description: { type: 'string', description: 'What this tool does — shown to the agent when deciding whether to call it' },
        input_schema: {
          type: 'object',
          description: 'JSON Schema for the tool\'s input params (shown to agents and used for validation)',
        },
        output_schema: {
          type: 'object',
          description: 'JSON Schema describing what this tool returns',
        },
        steps: {
          type: 'array',
          description: 'Ordered list of steps. Each step\'s output is available to subsequent steps via {{steps.name.*}}.',
          items: STEP_SCHEMA,
        },
      },
      required: ['name'],
    },
  },
  {
    name: 'metis_update_tool',
    description: 'Update an existing tool. Only provided fields are changed. Accepts the same fields as metis_create_tool plus tool_id. Replaces the entire steps array if provided.',
    inputSchema: {
      type: 'object',
      properties: {
        tool_id: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        input_schema: { type: 'object' },
        output_schema: { type: 'object' },
        steps: { type: 'array', items: STEP_SCHEMA },
      },
      required: ['tool_id'],
    },
  },
  {
    name: 'metis_delete_tool',
    description: 'Permanently delete a tool. Also removes it from any agents it is attached to.',
    inputSchema: { type: 'object', properties: { tool_id: { type: 'string' } }, required: ['tool_id'] },
  },
  {
    name: 'metis_run_tool',
    description: `Run a tool directly by its ID. Executes all steps end-to-end and returns the final output plus trace.
The run is saved to tool_runs history (triggered_by = "mcp").

Use this when you want to execute a tool pipeline directly — not via an agent run.

Input params:
- tool_id (string, required) — the UUID of the tool to run
- params (object, optional) — input params matching the tool's input_schema; values are available as {{params.key}} in steps
- user_message (string, optional) — context message for LLM steps that have no explicit prompt; injected as a user turn
- model (string, optional) — override the default model (default: google/gemini-2.0-flash-001)
- temperature (number, optional) — override the default temperature (default: 0.7)

Returns: { output, trace, status, duration_ms }`,
    inputSchema: {
      type: 'object',
      required: ['tool_id'],
      properties: {
        tool_id: { type: 'string', description: 'UUID of the tool to run' },
        params: { type: 'object', description: 'Input params for the tool (mapped to {{params.x}} interpolation)' },
        user_message: { type: 'string', description: 'Optional context message for LLM steps without an explicit prompt' },
        model: { type: 'string', description: 'Override the LLM model (default: google/gemini-2.0-flash-001)' },
        temperature: { type: 'number', description: 'Override the temperature (default: 0.7)' },
      },
    },
  },

  // ── Knowledge bases ──────────────────────────────────────────────────────────
  {
    name: 'metis_list_kbs',
    description: 'List all knowledge bases in the project.',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'metis_get_kb',
    description: 'Get a knowledge base by ID including document count and embedding model.',
    inputSchema: { type: 'object', properties: { kb_id: { type: 'string' } }, required: ['kb_id'] },
  },
  {
    name: 'metis_create_kb',
    description: 'Create a knowledge base. Uses text-embedding-3-small (1536-dim) by default.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
      },
      required: ['name'],
    },
  },
  {
    name: 'metis_delete_kb',
    description: 'Delete a knowledge base and all its documents.',
    inputSchema: { type: 'object', properties: { kb_id: { type: 'string' } }, required: ['kb_id'] },
  },
  {
    name: 'metis_ingest_document',
    description: 'Ingest a document into a KB. Use type "text" to ingest raw text content, or type "url" to fetch and ingest a webpage. The document is chunked and embedded automatically.',
    inputSchema: {
      type: 'object',
      properties: {
        kb_id: { type: 'string' },
        type: { type: 'string', enum: ['text', 'url'], description: '"text" to ingest raw content, "url" to fetch a webpage' },
        content: { type: 'string', description: 'Raw text content (required when type is "text")' },
        url: { type: 'string', description: 'URL to fetch and ingest (required when type is "url")' },
        title: { type: 'string', description: 'Optional title for the document' },
      },
      required: ['kb_id', 'type'],
    },
  },
  {
    name: 'metis_search_kb',
    description: 'Semantic vector search a knowledge base. Returns top_k most relevant chunks with scores.',
    inputSchema: {
      type: 'object',
      properties: {
        kb_id: { type: 'string' },
        query: { type: 'string', description: 'Natural language search query' },
        top_k: { type: 'number', description: 'Number of chunks to return, default 5' },
      },
      required: ['kb_id', 'query'],
    },
  },

  // ── Conversations ────────────────────────────────────────────────────────────
  {
    name: 'metis_list_conversations',
    description: 'List conversations ordered by most recent activity. Optionally filter by agent.',
    inputSchema: {
      type: 'object',
      properties: { agent_id: { type: 'string', description: 'Optional: filter by agent' } },
      required: [],
    },
  },
  {
    name: 'metis_get_messages',
    description: 'Get all messages for a conversation in chronological order.',
    inputSchema: { type: 'object', properties: { conversation_id: { type: 'string' } }, required: ['conversation_id'] },
  },
  {
    name: 'metis_reset_conversation',
    description: 'Delete all messages, memory KB, and summaries for a conversation. The conversation record itself is also removed. This is irreversible.',
    inputSchema: { type: 'object', properties: { conversation_id: { type: 'string', description: 'The conversation_id to reset' } }, required: ['conversation_id'] },
  },

  // ── Secrets ──────────────────────────────────────────────────────────────────
  {
    name: 'metis_list_secrets',
    description: 'List secret names (not values) stored in the project. Use secret names in CODE_STEP configs via the secrets[] array, or reference them as {{secrets.SECRET_NAME}} in interpolation.',
    inputSchema: { type: 'object', properties: {}, required: [] },
  },
  {
    name: 'metis_set_secret',
    description: 'Set or update a project secret (API keys, tokens, etc.). Values are stored encrypted and never returned in API responses.',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Secret name in SCREAMING_SNAKE_CASE, e.g. "OPENROUTER_API_KEY"' },
        value: { type: 'string', description: 'Secret value' },
      },
      required: ['name', 'value'],
    },
  },
  {
    name: 'metis_delete_secret',
    description: 'Delete a secret by name.',
    inputSchema: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
  },
] as const

type ToolName = typeof MCP_TOOLS[number]['name']

// ── Tool implementations ──────────────────────────────────────────────────────

async function executeTool(name: ToolName, args: Record<string, unknown>, projectId: string): Promise<unknown> {
  const db = getDb()

  switch (name) {
    // ── Agents ──
    case 'metis_list_agents': {
      const { data, error } = await db.from('agents').select('*').eq('project_id', projectId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    }
    case 'metis_get_agent': {
      const { data, error } = await db.from('agents').select('*').eq('id', args.agent_id).eq('project_id', projectId).single()
      if (error) throw error
      return data
    }
    case 'metis_create_agent': {
      const { data, error } = await db.from('agents').insert({ ...args, project_id: projectId }).select().single()
      if (error) throw error
      return data
    }
    case 'metis_update_agent': {
      const { agent_id, ...updates } = args
      const { data, error } = await db.from('agents').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', agent_id).eq('project_id', projectId).select().single()
      if (error) throw error
      return data
    }
    case 'metis_delete_agent': {
      const { error } = await db.from('agents').delete().eq('id', args.agent_id).eq('project_id', projectId)
      if (error) throw error
      return { deleted: true }
    }
    case 'metis_publish_agent': {
      const { data, error } = await db.from('agents').update({ published: true, updated_at: new Date().toISOString() }).eq('id', args.agent_id).eq('project_id', projectId).select('id, published').single()
      if (error) throw error
      return data
    }
    case 'metis_unpublish_agent': {
      const { data, error } = await db.from('agents').update({ published: false, updated_at: new Date().toISOString() }).eq('id', args.agent_id).eq('project_id', projectId).select('id, published').single()
      if (error) throw error
      return data
    }
    case 'metis_list_runs': {
      const { data: agents, error: agentsErr } = await db.from('agents').select('id').eq('project_id', projectId)
      if (agentsErr) throw agentsErr
      const agentIds = (agents ?? []).map((a: { id: string }) => a.id)
      if (agentIds.length === 0) return []
      if (args.agent_id && !agentIds.includes(args.agent_id as string)) return []
      const q = db
        .from('agent_runs')
        .select('id, agent_id, status, started_at, completed_at')
        .in('agent_id', args.agent_id ? [args.agent_id as string] : agentIds)
        .order('started_at', { ascending: false })
      const { data, error } = await q
      if (error) throw error
      return data
    }
    case 'metis_get_run': {
      const { data, error } = await db.from('agent_runs').select('*').eq('id', args.run_id).single()
      if (error) throw error
      if (!data) throw new Error('Run not found')
      const owned = await assertAgentInProject(db, data.agent_id as string, projectId)
      if (!owned) throw new Error('Run not found')
      return shapeRun(data)
    }
    case 'metis_get_agent_usage': {
      const owned = await assertAgentInProject(db, args.agent_id as string, projectId)
      if (!owned) throw new Error('Agent not found')
      const { rows, truncated } = await queryAgentUsageRows(
        db,
        args.agent_id as string,
        (args.from as string | undefined) ?? null,
        (args.to as string | undefined) ?? null,
      )
      return aggregateAgentUsage(rows, truncated)
    }
    // ── Agent-Tool wiring ──
    case 'metis_list_agent_tools': {
      const { data, error } = await db
        .from('agent_tools')
        .select('auto_execute, default_params, execution_order, tool:tools(*)')
        .eq('agent_id', args.agent_id)
        .order('execution_order', { ascending: true })
      if (error) throw error
      return data ?? []
    }
    case 'metis_attach_tool_to_agent': {
      const { data, error } = await db
        .from('agent_tools')
        .insert({
          agent_id: args.agent_id,
          tool_id: args.tool_id,
          auto_execute: (args.auto_execute as boolean | undefined) ?? false,
          default_params: (args.default_params as Record<string, unknown> | undefined) ?? {},
          execution_order: (args.execution_order as number | undefined) ?? 0,
        })
        .select('auto_execute, default_params, execution_order, tool:tools(*)')
        .single()
      if (error) throw error
      return data
    }
    case 'metis_detach_tool_from_agent': {
      const { error } = await db
        .from('agent_tools')
        .delete()
        .eq('agent_id', args.agent_id)
        .eq('tool_id', args.tool_id)
      if (error) throw error
      return { detached: true }
    }
    // ── Tools ──
    case 'metis_list_tools': {
      const { data, error } = await db.from('tools').select('*').eq('project_id', projectId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    }
    case 'metis_get_tool': {
      const { data, error } = await db.from('tools').select('*').eq('id', args.tool_id).eq('project_id', projectId).single()
      if (error) throw error
      return data
    }
    case 'metis_create_tool': {
      const { data, error } = await db.from('tools').insert({ ...args, project_id: projectId, steps: args.steps ?? [] }).select().single()
      if (error) throw error
      return data
    }
    case 'metis_update_tool': {
      const { tool_id, ...updates } = args
      const { data, error } = await db.from('tools').update({ ...updates, updated_at: new Date().toISOString() }).eq('id', tool_id).eq('project_id', projectId).select().single()
      if (error) throw error
      return data
    }
    case 'metis_delete_tool': {
      const { error } = await db.from('tools').delete().eq('id', args.tool_id).eq('project_id', projectId)
      if (error) throw error
      return { deleted: true }
    }
    case 'metis_run_tool': {
      const { tool_id, params, user_message, model, temperature } = args as {
        tool_id: string
        params?: Record<string, unknown>
        user_message?: string
        model?: string
        temperature?: number
      }

      const startTime = Date.now()

      // Trigger the persisting tool run
      const triggerRes = await fetch(`${API_BASE_URL}/api/v1/tools/${tool_id}/runs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Project-Id': projectId },
        body: JSON.stringify({ params, user_message, model, temperature, triggered_by: 'mcp' }),
      })
      if (!triggerRes.ok) {
        const errBody = await triggerRes.json().catch(() => ({})) as { error?: string }
        return textContent({ error: errBody.error ?? `HTTP ${triggerRes.status}` })
      }
      const triggerData = await triggerRes.json() as { data: { run_id: string; status: string } }
      const runId = triggerData.data.run_id

      // Poll until completed or failed (max 120s)
      const POLL_INTERVAL_MS = 1000
      const TIMEOUT_MS = 120_000
      const deadline = Date.now() + TIMEOUT_MS

      while (Date.now() < deadline) {
        await new Promise(r => setTimeout(r, POLL_INTERVAL_MS))
        const pollRes = await fetch(`${API_BASE_URL}/api/v1/tool-runs/${runId}`, {
          headers: { 'X-Project-Id': projectId },
        })
        if (!pollRes.ok) continue
        const pollData = await pollRes.json() as { data: { status: string; output: unknown; trace: unknown; error: string | null } }
        const run = pollData.data
        if (run.status !== 'running') {
          return textContent({
            status: run.status,
            output: run.output,
            trace: run.trace,
            error: run.error,
            duration_ms: Date.now() - startTime,
          })
        }
      }

      return textContent({ error: 'Tool run timed out after 120 seconds', run_id: runId })
    }
    // ── Knowledge Bases ──
    case 'metis_list_kbs': {
      const { data, error } = await db.from('knowledge_bases').select('*').eq('project_id', projectId).order('created_at', { ascending: false })
      if (error) throw error
      return data
    }
    case 'metis_get_kb': {
      const { data, error } = await db.from('knowledge_bases').select('*').eq('id', args.kb_id).eq('project_id', projectId).single()
      if (error) throw error
      return data
    }
    case 'metis_create_kb': {
      const { data, error } = await db.from('knowledge_bases').insert({ name: args.name, description: args.description ?? null, project_id: projectId, embedding_model: 'openai/text-embedding-3-small' }).select().single()
      if (error) throw error
      return data
    }
    case 'metis_delete_kb': {
      const { error } = await db.from('knowledge_bases').delete().eq('id', args.kb_id).eq('project_id', projectId)
      if (error) throw error
      return { deleted: true }
    }
    case 'metis_ingest_document': {
      const res = await fetch(`${API_BASE_URL}/api/v1/kb/${args.kb_id}/ingest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Project-Id': projectId },
        body: JSON.stringify({ type: args.type, content: args.content, url: args.url, title: args.title }),
      })
      if (!res.ok) throw new Error(`Ingest failed: ${res.status}`)
      return (await res.json() as { data: unknown }).data
    }
    case 'metis_search_kb': {
      const { searchKb } = await import('../kb/search.service.js')
      return searchKb(args.kb_id as string, args.query as string, (args.top_k as number) ?? 5)
    }
    // ── Conversations ──
    case 'metis_list_conversations': {
      let q = db.from('conversations').select('*').eq('project_id', projectId).order('last_active_at', { ascending: false })
      if (args.agent_id) q = q.eq('agent_id', args.agent_id)
      const { data, error } = await q
      if (error) throw error
      return data
    }
    case 'metis_get_messages': {
      const { data, error } = await db.from('messages').select('*').eq('conversation_id', args.conversation_id).order('created_at', { ascending: true })
      if (error) throw error
      return data
    }
    case 'metis_reset_conversation': {
      const convId = args.conversation_id as string
      // Verify ownership
      const { data: conv, error: convLookupErr } = await db
        .from('conversations')
        .select('id, conversation_id')
        .eq('conversation_id', convId)
        .eq('project_id', projectId)
        .single()
      if (convLookupErr && convLookupErr.code !== 'PGRST116') throw convLookupErr
      if (!conv) throw new Error(`Conversation not found: ${convId}`)

      // Delete memory KB if present
      const { data: memKb } = await db
        .from('knowledge_bases')
        .select('id')
        .eq('name', `conv:${convId}:memory`)
        .eq('project_id', projectId)
        .single()
      if (memKb) {
        const { error: kbErr } = await db
          .from('knowledge_bases')
          .delete()
          .eq('id', memKb.id)
          .eq('project_id', projectId)
        if (kbErr) throw new Error(`Failed to delete memory KB: ${kbErr.message}`)
      }

      // Delete conversation row (cascades to messages + summaries)
      const { error: convErr } = await db
        .from('conversations')
        .delete()
        .eq('conversation_id', convId)
        .eq('project_id', projectId)
      if (convErr) throw new Error(`Failed to delete conversation: ${convErr.message}`)

      return { message: `Conversation ${convId} reset successfully` }
    }
    // ── Secrets ──
    case 'metis_list_secrets': {
      const { data, error } = await db.from('project_secrets').select('name, created_at').eq('project_id', projectId)
      if (error) throw error
      return data
    }
    case 'metis_set_secret': {
      const { data, error } = await db.from('project_secrets').upsert({ project_id: projectId, name: args.name, value_encrypted: args.value }, { onConflict: 'project_id,name' }).select('name').single()
      if (error) throw error
      return data
    }
    case 'metis_delete_secret': {
      const { error } = await db.from('project_secrets').delete().eq('project_id', projectId).eq('name', args.name)
      if (error) throw error
      return { deleted: true }
    }
    default: {
      const _exhaustive: never = name
      throw new Error(`Unhandled tool: ${_exhaustive}`)
    }
  }
}

// ── Public dispatcher ─────────────────────────────────────────────────────────

export async function handleMcpRequest(req: JsonRpcRequest, projectId: string): Promise<JsonRpcResponse> {
  try {
    switch (req.method) {
      case 'initialize':
        return ok(req.id, {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'the-metis', version: '1.0.0' },
        })

      case 'notifications/initialized':
        // Notifications have no id and require no response; return null to signal 202
        return null as unknown as JsonRpcResponse

      case 'tools/list':
        return ok(req.id, { tools: MCP_TOOLS })

      case 'tools/call': {
        const { name, arguments: args = {} } = req.params as { name: string; arguments: Record<string, unknown> }
        const toolNames = MCP_TOOLS.map(t => t.name) as string[]
        if (!toolNames.includes(name)) {
          return err(req.id, -32602, `Unknown tool: ${name}`)
        }
        const result = await executeTool(name as ToolName, args, projectId)
        return ok(req.id, textContent(result))
      }

      default:
        return err(req.id, -32601, `Method not found: ${req.method}`)
    }
  } catch (e) {
    return err(req.id, -32603, e instanceof Error ? e.message : 'Internal error')
  }
}
