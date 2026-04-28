import type { StepContext } from '../../../types.js'

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'

export interface LlmProviderConfig {
  base_url?: string
}

export function resolveChatCompletionsUrl(baseUrl?: string): string {
  const normalized = baseUrl?.trim()
  if (!normalized) return OPENROUTER_URL
  if (normalized.endsWith('/chat/completions')) return normalized
  if (normalized.endsWith('/v1')) return `${normalized}/chat/completions`
  return `${normalized.replace(/\/+$/, '')}/chat/completions`
}

export interface LLMStepConfig {
  model?: string
  system_prompt?: string
  prompt?: string
  temperature?: number
  images?: string[]
}

export interface LLMStepResult {
  content: string
  model: string
  usage: { prompt_tokens: number; completion_tokens: number }
  raw: unknown
}

export function interpolate(template: string, context: StepContext): string {
  return template.replace(/\{\{([\w.]+)\}\}/g, (_, path: string) => {
    const parts = path.split('.')
    const root: Record<string, unknown> = {
      steps: context.steps,
      secrets: context.secrets,
      params: context.params,
    }
    let value: unknown = root
    for (const part of parts) {
      value = (value as Record<string, unknown>)?.[part]
    }
    // Fallback: if single-segment path not found in root, try params (supports {{name}} as alias for {{params.name}})
    if (value == null && !path.includes('.') && context.params) {
      value = (context.params as Record<string, unknown>)[path]
    }
    return value != null ? String(value) : `{{${path}}}`
  })
}

/**
 * Resolves a dot-path like "steps.fetch_users" against the step context,
 * returning the raw value (not stringified). Used by LOOP_STEP.
 * Strips surrounding {{ }} if present.
 */
export function resolveValue(path: string, context: StepContext): unknown {
  const cleaned = path.trim().replace(/^\{\{/, '').replace(/\}\}$/, '').trim()
  const parts = cleaned.split('.')
  const root: Record<string, unknown> = {
    steps: context.steps,
    secrets: context.secrets,
    params: context.params,
  }
  let value: unknown = root
  for (const part of parts) {
    value = (value as Record<string, unknown>)?.[part]
  }
  return value
}

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

type Message = { role: string; content: string | ContentPart[] }

function buildUserMessage(text: string, images: string[]): Message {
  if (images.length === 0) return { role: 'user', content: text }
  const parts: ContentPart[] = [
    ...images.map(url => ({ type: 'image_url' as const, image_url: { url } })),
    { type: 'text' as const, text },
  ]
  return { role: 'user', content: parts }
}

export async function runLLMStep(
  config: LLMStepConfig,
  messages: Array<{ role: string; content: string }>,
  agentModel: string,
  agentTemperature: number,
  context: StepContext,
  apiKey?: string,
  providerConfig?: LlmProviderConfig
): Promise<LLMStepResult> {
  const resolvedKey = apiKey
  if (!resolvedKey) throw new Error('No LLM API key provided. Set OPENROUTER_API_KEY or configure an LLM provider.')
  const endpoint = resolveChatCompletionsUrl(providerConfig?.base_url)
  const model = config.model ?? agentModel
  const temperature = config.temperature ?? agentTemperature

  const resolvedImages = (config.images ?? [])
    .map(url => interpolate(url, context))
    .filter(url => url.startsWith('http') || url.startsWith('data:'))

  let finalMessages: Message[]

  if (config.prompt) {
    // Standalone prompt mode: use only the interpolated prompt as a user message
    const promptText = interpolate(config.prompt, context)
    finalMessages = [buildUserMessage(promptText, resolvedImages)]
    if (config.system_prompt) {
      finalMessages = [
        { role: 'system', content: interpolate(config.system_prompt, context) },
        ...finalMessages,
      ]
    }
  } else {
    finalMessages = messages.filter(m => m.role !== 'system')
    if (config.system_prompt) {
      finalMessages = [
        { role: 'system', content: interpolate(config.system_prompt, context) },
        ...finalMessages,
      ]
    } else {
      const systemMsg = messages.find(m => m.role === 'system')
      if (systemMsg) finalMessages = [systemMsg, ...finalMessages]
    }
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${resolvedKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model, messages: finalMessages, temperature }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`LLM provider error ${res.status}: ${text}`)
  }

  const data = await res.json() as {
    choices: Array<{ message: { content: string } }>
    model: string
    usage: { prompt_tokens: number; completion_tokens: number }
  }

  return { content: data.choices[0].message.content, model: data.model, usage: data.usage, raw: data }
}

export interface ToolDefinition {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

export interface ToolCall {
  id: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

export interface LLMWithToolsResult {
  content: string | null
  tool_calls: ToolCall[] | null
  model: string
  usage: { prompt_tokens: number; completion_tokens: number }
  /** Raw provider response body, passed through for downstream usage extraction. */
  raw: unknown
}

export type ChatMessage = Record<string, unknown>

export async function runLLMWithTools(
  messages: ChatMessage[],
  model: string,
  temperature: number,
  tools: ToolDefinition[],
  apiKey?: string,
  providerConfig?: LlmProviderConfig
): Promise<LLMWithToolsResult> {
  const resolvedKey = apiKey
  if (!resolvedKey) throw new Error('No LLM API key provided. Set OPENROUTER_API_KEY or configure an LLM provider.')
  const endpoint = resolveChatCompletionsUrl(providerConfig?.base_url)

  const body: Record<string, unknown> = { model, messages, temperature }
  if (tools.length > 0) {
    body.tools = tools
    body.tool_choice = 'auto'
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resolvedKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`LLM provider error ${res.status}: ${text}`)
  }

  const data = await res.json() as {
    choices: Array<{
      message: {
        content: string | null
        tool_calls?: ToolCall[]
      }
    }>
    model: string
    usage: { prompt_tokens: number; completion_tokens: number }
  }

  const msg = data.choices[0].message
  return {
    content: msg.content ?? null,
    tool_calls: msg.tool_calls?.length ? msg.tool_calls : null,
    model: data.model,
    usage: data.usage,
    raw: data,
  }
}
