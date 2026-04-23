import type {
  AgentDetail,
  AgentPayload,
  AgentSummary,
  ConversationDetail,
  ConversationSummary,
  KnowledgeBaseDetail,
  KnowledgeBasePayload,
  KnowledgeBaseSummary,
  ListResponse,
  RunDetail,
  RunSummary,
  SettingsState,
  ToolDetail,
  ToolPayload,
  ToolSummary,
} from './types'

type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiRequestOptions {
  query?: Record<string, string | number | boolean | null | undefined>
  body?: unknown
  headers?: HeadersInit
  signal?: AbortSignal
}

export class ApiError extends Error {
  status: number
  payload: unknown

  constructor(message: string, status: number, payload: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

export interface ApiClientConfig {
  baseUrl?: string
  fetchImpl?: typeof fetch
}

function getDefaultBaseUrl() {
  const envBaseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined

  return (envBaseUrl ?? '/api').replace(/\/$/, '')
}

function buildUrl(baseUrl: string, path: string, query?: ApiRequestOptions['query']) {
  const queryString = new URLSearchParams()

  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === null || value === undefined || value === '') {
        continue
      }

      queryString.set(key, String(value))
    }
  }

  const resolvedPath = path.startsWith('http')
    ? path
    : baseUrl.startsWith('http')
      ? new URL(path, `${baseUrl.replace(/\/$/, '')}/`).toString()
      : `${baseUrl.replace(/\/$/, '')}${path}`

  const suffix = queryString.toString()

  return suffix ? `${resolvedPath}?${suffix}` : resolvedPath
}

async function readResponseBody(response: Response) {
  const contentType = response.headers.get('content-type') ?? ''

  if (response.status === 204) {
    return null
  }

  if (contentType.includes('application/json')) {
    return response.json()
  }

  return response.text()
}

function createRequestError(response: Response, payload: unknown) {
  const message =
    typeof payload === 'object' && payload && 'message' in payload
      ? String((payload as { message?: unknown }).message ?? response.statusText)
      : response.statusText || `Request failed with status ${response.status}`

  return new ApiError(message, response.status, payload)
}

export function createApiClient(config: ApiClientConfig = {}) {
  const baseUrl = (config.baseUrl ?? getDefaultBaseUrl()).replace(/\/$/, '')
  const fetchImpl = config.fetchImpl ?? fetch

  async function request<T>(method: ApiMethod, path: string, options: ApiRequestOptions = {}) {
    const response = await fetchImpl(buildUrl(baseUrl, path, options.query), {
      method,
      headers: {
        'content-type': 'application/json',
        ...options.headers,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })

    const payload = await readResponseBody(response)

    if (!response.ok) {
      throw createRequestError(response, payload)
    }

    return payload as T
  }

  return {
    request,
    agents: {
      list: (query?: Record<string, string | number | boolean | null | undefined>) =>
        request<ListResponse<AgentSummary>>('GET', '/v1/agents', { query }),
      get: (agentId: string) => request<AgentDetail>('GET', `/v1/agents/${agentId}`),
      create: (input: AgentPayload) => request<AgentDetail>('POST', '/v1/agents', { body: input }),
      update: (agentId: string, input: AgentPayload) =>
        request<AgentDetail>('PUT', `/v1/agents/${agentId}`, { body: input }),
      remove: (agentId: string) => request<void>('DELETE', `/v1/agents/${agentId}`),
    },
    tools: {
      list: (query?: Record<string, string | number | boolean | null | undefined>) =>
        request<ListResponse<ToolSummary>>('GET', '/v1/tools', { query }),
      get: (toolId: string) => request<ToolDetail>('GET', `/v1/tools/${toolId}`),
      create: (input: ToolPayload) => request<ToolDetail>('POST', '/v1/tools', { body: input }),
      update: (toolId: string, input: ToolPayload) =>
        request<ToolDetail>('PUT', `/v1/tools/${toolId}`, { body: input }),
      remove: (toolId: string) => request<void>('DELETE', `/v1/tools/${toolId}`),
      run: (toolId: string, input?: Record<string, unknown>) =>
        request<{ runId: string; status: string; output?: unknown }>('POST', `/v1/tools/${toolId}/run`, {
          body: input ?? {},
        }),
    },
    kb: {
      list: (query?: Record<string, string | number | boolean | null | undefined>) =>
        request<ListResponse<KnowledgeBaseSummary>>('GET', '/v1/knowledge-bases', { query }),
      get: (kbId: string) => request<KnowledgeBaseDetail>('GET', `/v1/knowledge-bases/${kbId}`),
      create: (input: KnowledgeBasePayload) =>
        request<KnowledgeBaseDetail>('POST', '/v1/knowledge-bases', { body: input }),
      update: (kbId: string, input: KnowledgeBasePayload) =>
        request<KnowledgeBaseDetail>('PUT', `/v1/knowledge-bases/${kbId}`, { body: input }),
      remove: (kbId: string) => request<void>('DELETE', `/v1/knowledge-bases/${kbId}`),
      search: (kbId: string, input: { query: string; limit?: number }) =>
        request<{ matches: Array<{ id: string; title: string; score: number }> }>(
          'POST',
          `/v1/knowledge-bases/${kbId}/search`,
          { body: input },
        ),
    },
    runs: {
      list: (query?: Record<string, string | number | boolean | null | undefined>) =>
        request<ListResponse<RunSummary>>('GET', '/v1/runs', { query }),
      get: (runId: string) => request<RunDetail>('GET', `/v1/runs/${runId}`),
      cancel: (runId: string) => request<RunDetail>('POST', `/v1/runs/${runId}/cancel`),
      retry: (runId: string) => request<RunDetail>('POST', `/v1/runs/${runId}/retry`),
    },
    conversations: {
      list: (query?: Record<string, string | number | boolean | null | undefined>) =>
        request<ListResponse<ConversationSummary>>('GET', '/v1/conversations', { query }),
      get: (conversationId: string) =>
        request<ConversationDetail>('GET', `/v1/conversations/${conversationId}`),
      sendMessage: (conversationId: string, input: { message: string }) =>
        request<ConversationDetail>('POST', `/v1/conversations/${conversationId}/messages`, { body: input }),
      archive: (conversationId: string) =>
        request<ConversationDetail>('POST', `/v1/conversations/${conversationId}/archive`),
    },
    settings: {
      get: () => request<SettingsState>('GET', '/v1/settings'),
      update: (input: Partial<SettingsState>) => request<SettingsState>('PATCH', '/v1/settings', { body: input }),
    },
  }
}

export const apiClient = createApiClient()

export type ApiClient = ReturnType<typeof createApiClient>
