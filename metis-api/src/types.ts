export interface Agent {
  id: string
  project_id: string
  provider_id?: string | null
  name: string
  instructions: string
  params_schema: Record<string, unknown>
  model: string
  temperature: number
  max_iterations: number
  action_behaviour: 'always-ask' | 'never-ask'
  output_schema: Record<string, unknown> | null
  output_mode: 'text' | 'json'
  memory_config: MemoryConfig
  published: boolean
  created_at: string
  updated_at: string
}

export interface LlmProvider {
  id: string
  project_id: string
  name: string
  provider_type: 'openrouter' | 'gemini' | 'openai'
  api_key_secret_name: string
  base_url: string | null
  is_default: boolean
  created_at: string
  updated_at: string
}

export interface MemoryConfig {
  compaction_threshold: number   // was: summary_threshold; messages per epoch before compaction fires
  recent_window: number
  summary_model: string
  kb_retrieval_enabled: boolean
  kb_ids?: string[]          // user-created KBs to search during retrieval
}

export type StepType = 'LLM_STEP' | 'API_STEP' | 'CODE_STEP' | 'KB_STEP' | 'MCP_STEP' | 'TRANSFORM_STEP' | 'LOOP_STEP' | 'CONDITION_STEP'

export interface Step {
  name: string
  type: StepType
  config: Record<string, unknown>
}

export interface Tool {
  id: string
  project_id: string
  name: string
  description: string
  input_schema: Record<string, unknown>
  output_schema: Record<string, unknown>
  steps: Step[]
  created_at: string
  updated_at: string
}

export interface AgentTool {
  agent_id: string
  tool_id: string
  auto_execute: boolean
  default_params: Record<string, unknown>
  execution_order: number
}

export interface Conversation {
  id: string
  project_id: string
  agent_id: string
  conversation_id: string
  created_at: string
  last_active_at: string
}

export interface Message {
  id: string
  conversation_id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  metadata: Record<string, unknown>
  created_at: string
}

export interface NormalizedUsage {
  model: string
  input_tokens: number
  output_tokens: number
  cached_input_tokens: number
  cost_usd: number | null
  pricing_model_version: string
}

export interface AgentRun {
  id: string
  agent_id: string
  conversation_id: string | null
  status: 'queued' | 'running' | 'completed' | 'failed'
  input: unknown
  output: unknown
  trace: TraceEntry[]
  started_at: string
  completed_at: string | null
  input_tokens: number | null
  output_tokens: number | null
  cached_input_tokens: number | null
  cost_usd: number | null
  pricing_model_version: string | null
}

export interface TraceEntry {
  step_name: string
  step_type: StepType
  input: unknown
  output: unknown
  duration_ms: number
  timestamp: string
  usage?: NormalizedUsage
}

export type AgentResponse = Record<string, unknown>

export interface OrchestratorResult {
  response: AgentResponse
  trace: TraceEntry[]
}

export interface StepContext {
  steps: Record<string, unknown>   // outputs of previous steps keyed by step name
  secrets: Record<string, string>  // decrypted project secrets
  params: Record<string, unknown>  // agent run params (e.g. creator_name)
}

export interface AgentRunJob {
  runId: string
  agentId: string
  projectId: string
  conversationId: string
  userMessage: string
  params: Record<string, unknown>
  triggerId?: string
}

export interface AgentTrigger {
  id: string
  agent_id: string
  project_id: string
  type: 'webhook' | 'schedule'
  name: string
  enabled: boolean
  config: Record<string, unknown>
  webhook_token: string | null
  callback_url: string | null
  message_template: string | null
  last_fired_at: string | null
  created_at: string
  updated_at: string
}

export interface KnowledgeBase {
  id: string
  project_id: string
  name: string
  description: string | null
  embedding_model: string
  created_at: string
}

export interface KbDocument {
  id: string
  kb_id: string
  title: string | null
  source_type: 'text' | 'pdf' | 'url'
  source_url: string | null
  raw_text: string
  metadata: Record<string, unknown>
  created_at: string
}

export interface KbChunk {
  id: string
  kb_id: string
  document_id: string
  content: string
  embedding: number[] | null
  chunk_index: number
  metadata: Record<string, unknown>
  created_at: string
}

export interface KbChunkResult {
  id: string
  content: string
  chunk_index: number
  metadata: Record<string, unknown>
  parent_text: string
  similarity: number
}
