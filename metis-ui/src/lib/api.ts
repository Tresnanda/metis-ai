import { useMemo } from "react"
import { useQuery } from "@tanstack/react-query"

import { useMetisSession } from "@/lib/metis-session"

type ApiEnvelope<T> = { data: T }
type ApiMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE"

export type AgentRecord = {
  id: string
  name: string
  instructions: string
  params_schema: Record<string, unknown>
  model: string
  temperature: number
  max_iterations: number
  action_behaviour: "always-ask" | "never-ask"
  output_schema: Record<string, unknown> | null
  output_mode: "text" | "json"
  memory_config: {
    compaction_threshold: number
    recent_window: number
    summary_model: string
    kb_retrieval_enabled: boolean
    kb_ids?: string[]
  }
  published: boolean
  created_at?: string
  updated_at?: string
  provider_id?: string | null
}

export type AgentToolRecord = {
  auto_execute: boolean
  execution_order: number
  default_params: Record<string, unknown>
  tool: ToolRecord
}

export type ToolStepRecord = {
  name: string
  type:
    | "LLM_STEP"
    | "API_STEP"
    | "CODE_STEP"
    | "KB_STEP"
    | "MCP_STEP"
    | "TRANSFORM_STEP"
    | "LOOP_STEP"
    | "CONDITION_STEP"
  config: Record<string, unknown>
}

export type ToolRecord = {
  id: string
  name: string
  description?: string | null
  input_schema: Record<string, unknown>
  output_schema: Record<string, unknown>
  steps: ToolStepRecord[]
  created_at?: string
  updated_at?: string
}

export type KnowledgeBaseRecord = {
  id: string
  name: string
  description?: string | null
  embedding_model?: string | null
  created_at?: string | null
}

export type KbDocumentRecord = {
  id: string
  title?: string | null
  source_type: "text" | "pdf" | "url"
  source_url?: string | null
  raw_text?: string
  metadata?: Record<string, unknown>
  created_at?: string
}

export type RunRecord = {
  id: string
  agent_id: string
  conversation_id?: string | null
  status: string
  input?: unknown
  started_at?: string | null
  completed_at?: string | null
  input_tokens?: number | null
  output_tokens?: number | null
  cached_input_tokens?: number | null
  cost_usd?: number | null
  pricing_model_version?: string | null
  output?: unknown
  trace?: Array<{
    step_name?: string
    step_type?: string
    input?: unknown
    output?: unknown
    duration_ms?: number
    timestamp?: string
  }>
}

export type ConversationRecord = {
  id: string
  agent_id: string
  conversation_id: string
  created_at: string
  last_active_at?: string | null
}

export type MessageRecord = {
  id: string
  role: string
  content: string
  created_at: string
}

export type SecretRecord = {
  id: string
  name: string
  created_at?: string
}

export type McpConnectionRecord = {
  id: string
  name: string
  key_suffix: string
  created_at?: string
  last_used_at?: string | null
  key?: string
}

export type LlmProviderRecord = {
  id: string
  name: string
  provider_type: "openrouter" | "gemini" | "openai"
  api_key_secret_name: string
  base_url?: string | null
  is_default: boolean
  created_at?: string
  updated_at?: string
}

export type TriggerRecord = {
  id: string
  agent_id: string
  type: "webhook" | "schedule"
  name: string
  enabled: boolean
  config: Record<string, unknown>
  webhook_token?: string | null
  callback_url?: string | null
  message_template?: string | null
  created_at?: string
  updated_at?: string
}

export type InviteRecord = {
  id: string
  code: string
  uses: number
  max_uses: number
  expires_at?: string | null
  created_at?: string
}

export type MeProjectRecord = {
  id: string
  name: string
  org_id: string
  created_at?: string
}

export type AgentUsageRecord = {
  total_runs: number
  completed_runs: number
  failed_runs: number
  total_input_tokens: number
  total_output_tokens: number
  total_cached_input_tokens: number
  total_cost_usd: number
  by_day?: Array<{
    day: string
    runs: number
    completed_runs: number
    failed_runs: number
    input_tokens: number
    output_tokens: number
    cached_input_tokens: number
    cost_usd: number
  }>
  truncated?: boolean
}

export type TriggerRunResponse = {
  run_id: string
  conversation_id: string
}

export type ToolRunRecord = {
  id: string
  tool_id: string
  project_id: string
  status: "running" | "completed" | "failed"
  input?: Record<string, unknown> | null
  output?: unknown
  error?: string | null
  triggered_by?: "api" | "ui" | null
  started_at?: string | null
  completed_at?: string | null
  trace?: Array<{
    step_name: string
    step_type: string
    input?: unknown
    output?: unknown
    duration_ms?: number
    timestamp?: string
  }>
}

export type ChatCompletionResponse = {
  id: string
  object: string
  created: number
  model: string
  choices: Array<{
    index: number
    message: { role: string; content: string }
    finish_reason: string | null
  }>
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
  conversation_id?: string
  output?: unknown
}

export type HealthRecord = {
  ok: boolean
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

type SessionShape = {
  baseUrl: string
  token: string
  projectId: string
}

async function apiRequest<T>(
  session: SessionShape,
  method: ApiMethod,
  path: string,
  body?: unknown,
  init?: { headers?: HeadersInit; isFormData?: boolean }
) {
  const headers = new Headers(init?.headers)
  const trimmedToken = session.token.trim()
  const isJwtMode = Boolean(trimmedToken) && !trimmedToken.includes(":")

  if (trimmedToken) {
    headers.set("Authorization", `Bearer ${trimmedToken}`)
  }

  if (isJwtMode && session.projectId.trim() && !path.startsWith("/api/v1/me/")) {
    headers.set("X-Project-Id", session.projectId.trim())
  }

  const isFormData = init?.isFormData === true
  if (body !== undefined && !isFormData && !headers.has("content-type")) {
    headers.set("content-type", "application/json")
  }

  const response = await fetch(`${session.baseUrl.replace(/\/$/, "")}${path}`, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
  })

  const payload = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "error" in payload && payload.error
        ? String(payload.error)
        : response.statusText
    throw new ApiError(message || "Request failed", response.status)
  }

  return payload === null ? (null as T) : ((payload as ApiEnvelope<T>).data ?? payload) as T
}

export function useMetisReady() {
  const { session, authMode } = useMetisSession()
  return Boolean(
    session.baseUrl.trim() &&
      session.token.trim() &&
      (authMode !== "jwt" || session.projectId.trim())
  )
}

export function useMeReady() {
  const { session } = useMetisSession()
  return Boolean(session.baseUrl.trim() && session.token.trim())
}

export function useMetisApi() {
  const { session } = useMetisSession()

  return useMemo(
    () => ({
      session,
      request: <T,>(method: ApiMethod, path: string, body?: unknown, init?: { headers?: HeadersInit; isFormData?: boolean }) =>
        apiRequest<T>(session, method, path, body, init),
      health: () => apiRequest<HealthRecord>(session, "GET", "/health"),
      agents: {
        list: () => apiRequest<AgentRecord[]>(session, "GET", "/api/v1/agents"),
        get: (id: string) => apiRequest<AgentRecord>(session, "GET", `/api/v1/agents/${id}`),
        create: (body: Partial<AgentRecord>) => apiRequest<AgentRecord>(session, "POST", "/api/v1/agents", body),
        update: (id: string, body: Partial<AgentRecord>) =>
          apiRequest<AgentRecord>(session, "PATCH", `/api/v1/agents/${id}`, body),
        remove: (id: string) => apiRequest<null>(session, "DELETE", `/api/v1/agents/${id}`),
        publish: (id: string) => apiRequest<{ id: string; published: boolean }>(session, "POST", `/api/v1/agents/${id}/publish`),
        unpublish: (id: string) =>
          apiRequest<{ id: string; published: boolean }>(session, "POST", `/api/v1/agents/${id}/unpublish`),
        usage: (id: string) => apiRequest<AgentUsageRecord>(session, "GET", `/api/v1/agents/${id}/usage`),
        tools: {
          list: (agentId: string) => apiRequest<AgentToolRecord[]>(session, "GET", `/api/v1/agents/${agentId}/tools`),
          attach: (agentId: string, body: { tool_id: string; auto_execute?: boolean; default_params?: Record<string, unknown>; execution_order?: number }) =>
            apiRequest<AgentToolRecord>(session, "POST", `/api/v1/agents/${agentId}/tools`, body),
          update: (agentId: string, toolId: string, body: { auto_execute?: boolean; default_params?: Record<string, unknown>; execution_order?: number }) =>
            apiRequest<AgentToolRecord>(session, "PATCH", `/api/v1/agents/${agentId}/tools/${toolId}`, body),
          remove: (agentId: string, toolId: string) =>
            apiRequest<null>(session, "DELETE", `/api/v1/agents/${agentId}/tools/${toolId}`),
        },
        trigger: (id: string, body: { message: { role: string; content: string }; params?: Record<string, unknown>; conversation_id?: string }) =>
          apiRequest<TriggerRunResponse>(session, "POST", `/api/v1/agents/${id}/trigger`, body),
        triggers: {
          list: (agentId: string) => apiRequest<TriggerRecord[]>(session, "GET", `/api/v1/agents/${agentId}/triggers`),
          create: (agentId: string, body: Partial<TriggerRecord>) =>
            apiRequest<TriggerRecord>(session, "POST", `/api/v1/agents/${agentId}/triggers`, body),
          update: (agentId: string, triggerId: string, body: Partial<TriggerRecord>) =>
            apiRequest<TriggerRecord>(session, "PATCH", `/api/v1/agents/${agentId}/triggers/${triggerId}`, body),
          remove: (agentId: string, triggerId: string) =>
            apiRequest<null>(session, "DELETE", `/api/v1/agents/${agentId}/triggers/${triggerId}`),
        },
      },
      tools: {
        list: () => apiRequest<ToolRecord[]>(session, "GET", "/api/v1/tools"),
        get: (id: string) => apiRequest<ToolRecord>(session, "GET", `/api/v1/tools/${id}`),
        create: (body: Partial<ToolRecord>) => apiRequest<ToolRecord>(session, "POST", "/api/v1/tools", body),
        update: (id: string, body: Partial<ToolRecord>) =>
          apiRequest<ToolRecord>(session, "PATCH", `/api/v1/tools/${id}`, body),
        remove: (id: string) => apiRequest<null>(session, "DELETE", `/api/v1/tools/${id}`),
        run: (id: string, body: { input: Record<string, unknown> }) =>
          apiRequest<{ steps: Record<string, unknown>; final_output: unknown; total_duration_ms: number }>(session, "POST", `/api/v1/tools/${id}/run`, body),
        runStep: (id: string, body: { step_index: number; input: Record<string, unknown>; pinned_outputs?: Record<string, unknown> }) =>
          apiRequest<{ output: unknown; duration_ms: number; error?: string }>(session, "POST", `/api/v1/tools/${id}/run-step`, body),
      },
      kb: {
        list: () => apiRequest<KnowledgeBaseRecord[]>(session, "GET", "/api/v1/kb"),
        get: (id: string) => apiRequest<KnowledgeBaseRecord>(session, "GET", `/api/v1/kb/${id}`),
        create: (body: { name: string; description?: string; embedding_model?: string }) =>
          apiRequest<KnowledgeBaseRecord>(session, "POST", "/api/v1/kb", body),
        remove: (id: string) => apiRequest<null>(session, "DELETE", `/api/v1/kb/${id}`),
        ingest: (id: string, body: { type: "text" | "url"; content?: string; url?: string; title?: string; metadata?: Record<string, unknown> }) =>
          apiRequest<unknown>(session, "POST", `/api/v1/kb/${id}/ingest`, body),
        ingestFile: (id: string, form: FormData) =>
          apiRequest<unknown>(session, "POST", `/api/v1/kb/${id}/ingest-file`, form, { isFormData: true }),
        search: (id: string, body: { query: string; top_k?: number }) =>
          apiRequest<Array<{ id: string; content: string; similarity: number }>>(session, "POST", `/api/v1/kb/${id}/search`, body),
        documents: {
          list: (id: string) => apiRequest<KbDocumentRecord[]>(session, "GET", `/api/v1/kb/${id}/documents`),
          get: (id: string, docId: string) => apiRequest<KbDocumentRecord>(session, "GET", `/api/v1/kb/${id}/documents/${docId}`),
          remove: (id: string, docId: string) => apiRequest<null>(session, "DELETE", `/api/v1/kb/${id}/documents/${docId}`),
        },
      },
      runs: {
        list: (filters?: { agentId?: string; conversationId?: string; limit?: number }) => {
          const searchParams = new URLSearchParams()
          searchParams.set("limit", String(filters?.limit ?? 50))
          if (filters?.agentId) searchParams.set("agent_id", filters.agentId)
          if (filters?.conversationId) searchParams.set("conversation_id", filters.conversationId)
          return apiRequest<RunRecord[]>(session, "GET", `/api/v1/runs?${searchParams.toString()}`)
        },
        get: (id: string) => apiRequest<RunRecord>(session, "GET", `/api/v1/runs/${id}`),
      },
      conversations: {
        list: (filters?: { agentId?: string; limit?: number }) => {
          const searchParams = new URLSearchParams()
          searchParams.set("limit", String(filters?.limit ?? 50))
          if (filters?.agentId) searchParams.set("agent_id", filters.agentId)
          return apiRequest<ConversationRecord[]>(session, "GET", `/api/v1/conversations?${searchParams.toString()}`)
        },
        messages: (conversationId: string) =>
          apiRequest<MessageRecord[]>(
            session,
            "GET",
            `/api/v1/conversations/messages?conversation_id=${encodeURIComponent(conversationId)}`
          ),
        remove: (conversationId: string) =>
          apiRequest<null>(session, "DELETE", `/api/v1/conversations?conversation_id=${encodeURIComponent(conversationId)}`),
      },
      secrets: {
        list: () => apiRequest<SecretRecord[]>(session, "GET", "/api/v1/secrets"),
        upsert: (name: string, value: string) =>
          apiRequest<SecretRecord>(session, "PUT", `/api/v1/secrets/${encodeURIComponent(name)}`, { value }),
        remove: (name: string) =>
          apiRequest<null>(session, "DELETE", `/api/v1/secrets/${encodeURIComponent(name)}`),
        regenerateApiKey: () =>
          apiRequest<{ api_key: string }>(session, "POST", "/api/v1/project/api-key/regenerate"),
      },
      mcp: {
        list: () => apiRequest<McpConnectionRecord[]>(session, "GET", "/api/v1/mcp-connections"),
        create: (name: string) => apiRequest<McpConnectionRecord>(session, "POST", "/api/v1/mcp-connections", { name }),
        remove: (id: string) => apiRequest<null>(session, "DELETE", `/api/v1/mcp-connections/${id}`),
      },
      llmProviders: {
        list: () => apiRequest<LlmProviderRecord[]>(session, "GET", "/api/v1/llm-providers"),
        create: (body: Partial<LlmProviderRecord>) =>
          apiRequest<LlmProviderRecord>(session, "POST", "/api/v1/llm-providers", body),
        update: (id: string, body: Partial<LlmProviderRecord>) =>
          apiRequest<LlmProviderRecord>(session, "PATCH", `/api/v1/llm-providers/${id}`, body),
        remove: (id: string) => apiRequest<null>(session, "DELETE", `/api/v1/llm-providers/${id}`),
      },
      invites: {
        list: () => apiRequest<InviteRecord[]>(session, "GET", "/api/v1/invites"),
        create: (body: { max_uses?: number; expires_in_days?: number }) =>
          apiRequest<InviteRecord>(session, "POST", "/api/v1/invites", body),
        remove: (id: string) => apiRequest<null>(session, "DELETE", `/api/v1/invites/${id}`),
      },
      me: {
        projects: () => apiRequest<MeProjectRecord[]>(session, "GET", "/api/v1/me/projects"),
        setup: (body: { org_name?: string; project_name?: string }) =>
          apiRequest<MeProjectRecord>(session, "POST", "/api/v1/me/setup", body),
        join: (code: string) => apiRequest<{ org_id: string; projects: Array<{ id: string; name: string }>; message: string }>(session, "POST", "/api/v1/me/join", { code }),
      },
      migration: {
        exportAgent: (agentId: string) => apiRequest<Record<string, unknown>>(session, "GET", `/api/v1/migration/export/${agentId}`),
        import: (body: Record<string, unknown>) => apiRequest<Record<string, unknown>>(session, "POST", "/api/v1/migration/import", body),
      },
      toolRuns: {
        create: (
          toolId: string,
          body: {
            params?: Record<string, unknown>
            user_message?: string
            model?: string
            temperature?: number
            triggered_by?: "api" | "ui"
          }
        ) => apiRequest<{ run_id: string; status: string; error?: string }>(session, "POST", `/api/v1/tools/${toolId}/runs`, body),
        list: (filters?: { toolId?: string; status?: string; limit?: number }) => {
          const searchParams = new URLSearchParams()
          searchParams.set("limit", String(filters?.limit ?? 50))
          if (filters?.toolId) searchParams.set("tool_id", filters.toolId)
          if (filters?.status) searchParams.set("status", filters.status)
          return apiRequest<ToolRunRecord[]>(session, "GET", `/api/v1/tool-runs?${searchParams.toString()}`)
        },
        get: (id: string) => apiRequest<ToolRunRecord>(session, "GET", `/api/v1/tool-runs/${id}`),
      },
      chat: {
        complete: (body: {
          model: string
          messages: Array<{ role: string; content: string }>
          temperature?: number
          metadata?: Record<string, unknown>
          conversation_id?: string
        }) =>
          apiRequest<ChatCompletionResponse>(
            session,
            "POST",
            "/api/v1/chat/completions",
            {
              model: body.model,
              messages: body.messages,
              temperature: body.temperature,
              metadata: body.metadata,
            },
            {
              headers: body.conversation_id ? { "X-Conversation-Id": body.conversation_id } : undefined,
            }
          ),
      },
    }),
    [session]
  )
}

export function useAgentsQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "agents", api.session],
    enabled: ready,
    queryFn: api.agents.list,
  })
}

export function useAgentQuery(id?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "agent", id, api.session],
    enabled: ready && Boolean(id),
    queryFn: () => api.agents.get(String(id)),
  })
}

export function useAgentToolsQuery(agentId?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "agent-tools", agentId, api.session],
    enabled: ready && Boolean(agentId),
    queryFn: () => api.agents.tools.list(String(agentId)),
  })
}

export function useToolsQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "tools", api.session],
    enabled: ready,
    queryFn: api.tools.list,
  })
}

export function useToolQuery(id?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "tool", id, api.session],
    enabled: ready && Boolean(id),
    queryFn: () => api.tools.get(String(id)),
  })
}

export function useKnowledgeBasesQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "kb", api.session],
    enabled: ready,
    queryFn: api.kb.list,
  })
}

export function useKnowledgeBaseQuery(id?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "kb-detail", id, api.session],
    enabled: ready && Boolean(id),
    queryFn: () => api.kb.get(String(id)),
  })
}

export function useKnowledgeBaseDocumentsQuery(id?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "kb-documents", id, api.session],
    enabled: ready && Boolean(id),
    queryFn: () => api.kb.documents.list(String(id)),
  })
}

export function useRunsQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "runs", api.session],
    enabled: ready,
    queryFn: () => api.runs.list(),
  })
}

export function useRunQuery(id?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "run", id, api.session],
    enabled: ready && Boolean(id),
    queryFn: () => api.runs.get(String(id)),
  })
}

export function useConversationsQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "conversations", api.session],
    enabled: ready,
    queryFn: () => api.conversations.list(),
  })
}

export function useConversationMessagesQuery(conversationId?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "conversation-messages", conversationId, api.session],
    enabled: ready && Boolean(conversationId),
    queryFn: () => api.conversations.messages(String(conversationId)),
  })
}

export function useSecretsQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "secrets", api.session],
    enabled: ready,
    queryFn: api.secrets.list,
  })
}

export function useMcpConnectionsQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "mcp-connections", api.session],
    enabled: ready,
    queryFn: api.mcp.list,
  })
}

export function useLlmProvidersQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "llm-providers", api.session],
    enabled: ready,
    queryFn: api.llmProviders.list,
  })
}

export function useInvitesQuery() {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "invites", api.session],
    enabled: ready,
    queryFn: api.invites.list,
  })
}

export function useTriggersQuery(agentId?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "triggers", agentId, api.session],
    enabled: ready && Boolean(agentId),
    queryFn: () => api.agents.triggers.list(String(agentId)),
  })
}

export function useMeProjectsQuery() {
  const api = useMetisApi()
  const ready = useMeReady()
  return useQuery({
    queryKey: ["metis", "me-projects", api.session],
    enabled: ready,
    queryFn: api.me.projects,
  })
}

export function useAgentUsageQuery(agentId?: string, filters?: { from?: string; to?: string }) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "agent-usage", agentId, filters, api.session],
    enabled: ready && Boolean(agentId),
    queryFn: () => {
      const searchParams = new URLSearchParams()
      if (filters?.from) searchParams.set("from", filters.from)
      if (filters?.to) searchParams.set("to", filters.to)
      const suffix = searchParams.toString()
      return api.request<AgentUsageRecord>("GET", `/api/v1/agents/${String(agentId)}/usage${suffix ? `?${suffix}` : ""}`)
    },
  })
}

export function useToolRunsQuery(filters?: { toolId?: string; status?: string; limit?: number }) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "tool-runs", filters, api.session],
    enabled: ready,
    queryFn: () => api.toolRuns.list(filters),
  })
}

export function useToolRunQuery(id?: string) {
  const api = useMetisApi()
  const ready = useMetisReady()
  return useQuery({
    queryKey: ["metis", "tool-run", id, api.session],
    enabled: ready && Boolean(id),
    queryFn: () => api.toolRuns.get(String(id)),
  })
}
