export type ToolSchemaFieldType = 'string' | 'number' | 'boolean' | 'object' | 'array'

export interface ToolCanvasNode {
  id: string
  label: string
  kind: string
  status: string
  description: string
}

export interface ToolNodeDraft {
  id: string
  label: string
  kind: string
  status: string
  description: string
  enabled: boolean
  retries: number
  timeout: number
  notes: string
}

export interface ToolSchemaField {
  id: string
  name: string
  type: ToolSchemaFieldType
  required: boolean
  description: string
}

export interface ToolRunLog {
  id: string
  time: string
  tone: 'info' | 'success' | 'warning' | 'danger'
  message: string
}

export interface ToolDraft {
  name: string
  description: string
  schemaMode: 'easy' | 'expert'
  schemaFields: ToolSchemaField[]
  schemaJson: string
  runLogs: ToolRunLog[]
  output: string
}
