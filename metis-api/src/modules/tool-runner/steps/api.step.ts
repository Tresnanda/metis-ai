import { interpolate } from './llm.step.js'
import type { StepContext } from '../../../types.js'

export interface APIStepConfig {
  url: string
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  headers?: Record<string, string>
  body?: unknown
}

export interface APIStepResult {
  status: number
  data: unknown
}

export function interpolateObject(obj: unknown, ctx: StepContext): unknown {
  if (typeof obj === 'string') return interpolate(obj, ctx)
  if (Array.isArray(obj)) return obj.map(v => interpolateObject(v, ctx))
  if (obj && typeof obj === 'object') {
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>).map(([k, v]) => [k, interpolateObject(v, ctx)])
    )
  }
  return obj
}

export async function runAPIStep(config: APIStepConfig, context: StepContext): Promise<APIStepResult> {
  const url = interpolate(config.url, context)

  // Parse headers — may be a JSON string or an object
  let rawHeaders = config.headers ?? {}
  if (typeof rawHeaders === 'string') {
    const interpolated = interpolate(rawHeaders, context)
    try { rawHeaders = JSON.parse(interpolated) } catch { rawHeaders = {} }
  } else {
    rawHeaders = interpolateObject(rawHeaders, context) as Record<string, string>
  }
  const headers = rawHeaders as Record<string, string>

  const body = config.body ? interpolateObject(config.body, context) : undefined

  // Only set Content-Type for requests with body
  const fetchHeaders: Record<string, string> = { ...headers }
  if (body !== undefined && !fetchHeaders['Content-Type']) {
    fetchHeaders['Content-Type'] = 'application/json'
  }

  const res = await fetch(url, {
    method: config.method,
    headers: fetchHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`API step failed ${res.status}: ${text}`)
  }

  const text = await res.text()
  let data: unknown
  try { data = JSON.parse(text) } catch { data = text }

  return { status: res.status, data }
}
