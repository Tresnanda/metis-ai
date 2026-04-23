export type Density = 'compact' | 'comfortable' | 'spacious'

export type SortDirection = 'asc' | 'desc'

export interface SortState {
  key: string
  direction: SortDirection
}

export interface PaginationState {
  page: number
  pageSize: number
}

export interface ListResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
}

export interface PageUiPrefs {
  density: Density
}

export interface AgentSummary {
  id: string
  name: string
  status: 'ready' | 'draft' | 'error' | 'archived'
  description?: string
  updatedAt: string
}

export interface AgentDetail extends AgentSummary {
  instructions?: string
  toolIds: string[]
}

export interface AgentPayload {
  name: string
  description?: string
  instructions?: string
  toolIds?: string[]
}

export interface ToolSummary {
  id: string
  name: string
  kind: string
  status: 'active' | 'draft' | 'error'
  updatedAt: string
}

export interface ToolDetail extends ToolSummary {
  description?: string
  schema?: Record<string, unknown>
}

export interface ToolPayload {
  name: string
  description?: string
  kind?: string
  schema?: Record<string, unknown>
}

export interface KnowledgeBaseSummary {
  id: string
  name: string
  status: 'ready' | 'syncing' | 'failed'
  documentCount: number
  updatedAt: string
}

export interface KnowledgeBaseDetail extends KnowledgeBaseSummary {
  description?: string
  sourceCount?: number
}

export interface KnowledgeBasePayload {
  name: string
  description?: string
}

export interface RunSummary {
  id: string
  name: string
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'
  startedAt?: string
  completedAt?: string
}

export interface RunDetail extends RunSummary {
  trigger?: string
  logs?: string[]
  output?: unknown
}

export interface ConversationSummary {
  id: string
  title: string
  status: 'open' | 'resolved' | 'archived'
  updatedAt: string
}

export interface ConversationDetail extends ConversationSummary {
  messages?: Array<{
    id: string
    role: 'user' | 'assistant' | 'tool' | 'system'
    content: string
    createdAt: string
  }>
}

export interface SettingsState {
  organizationName: string
  workspaceName: string
  theme: 'system' | 'light' | 'dark'
  density: Density
}

