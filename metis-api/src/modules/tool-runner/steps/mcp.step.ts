import { interpolate } from './llm.step.js'
import { interpolateObject } from './api.step.js'
import type { StepContext } from '../../../types.js'

export interface MCPStepConfig {
  server_url: string
  auth?: string
  tool_name: string
  params: Record<string, unknown>
}

export interface MCPStepResult {
  content: string
  raw: unknown
}

async function mcpCall(
  url: string,
  toolName: string,
  args: Record<string, unknown>,
  auth?: string
): Promise<unknown> {
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      method: 'tools/call',
      params: { name: toolName, arguments: args },
      id: 1,
    }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`MCP server error ${res.status}: ${text}`)
  }

  let data: { result?: { content: Array<{ type: string; text?: string }> }; error?: { message: string } }
  try {
    data = await res.json() as typeof data
  } catch {
    throw new Error('Failed to parse MCP response as JSON')
  }

  if (data.error) throw new Error(`MCP error: ${data.error.message}`)
  return data.result
}

export async function runMCPStep(
  config: MCPStepConfig,
  context: StepContext
): Promise<MCPStepResult> {
  const url = interpolate(config.server_url, context)
  const auth = config.auth ? interpolate(config.auth, context) : undefined
  const args = interpolateObject(config.params, context) as Record<string, unknown>

  const result = await mcpCall(url, config.tool_name, args, auth) as {
    content?: Array<{ type: string; text?: string }>
  }

  const text = (result?.content ?? [])
    .filter(c => c.type === 'text')
    .map(c => c.text ?? '')
    .join('\n')

  return { content: text, raw: result }
}
