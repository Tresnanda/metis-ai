export interface RawUsage {
  model: string
  input_tokens: number
  output_tokens: number
  cached_input_tokens: number
}

/**
 * Normalizes usage from provider responses. Handles three response shapes:
 *   - OpenAI / OpenRouter: `usage.{prompt_tokens, completion_tokens, prompt_tokens_details.cached_tokens}`
 *   - Anthropic native:    `usage.{input_tokens, output_tokens, cache_read_input_tokens, cache_creation_input_tokens}`
 *   - Google Gemini:       `usageMetadata.{promptTokenCount, candidatesTokenCount, cachedContentTokenCount}`
 *
 * Missing fields default to 0 — never throws.
 *
 * `cached_input_tokens` surfaces tokens *read from* cache (the billable discount
 * axis). Anthropic's `cache_creation_input_tokens` is intentionally not added —
 * cache writes are billed at the full input rate and are already included in
 * `input_tokens`.
 */
export function extractUsage(raw: unknown, fallbackModel: string): RawUsage {
  const r = (raw ?? {}) as Record<string, unknown>
  const model = typeof r.model === 'string' ? r.model : fallbackModel

  // Google Gemini shape
  const geminiMeta = r.usageMetadata as Record<string, unknown> | undefined
  if (geminiMeta && (typeof geminiMeta.promptTokenCount === 'number' || typeof geminiMeta.candidatesTokenCount === 'number')) {
    return {
      model,
      input_tokens: toInt(geminiMeta.promptTokenCount),
      output_tokens: toInt(geminiMeta.candidatesTokenCount),
      cached_input_tokens: toInt(geminiMeta.cachedContentTokenCount),
    }
  }

  const usage = r.usage as Record<string, unknown> | undefined
  if (!usage) {
    return { model, input_tokens: 0, output_tokens: 0, cached_input_tokens: 0 }
  }

  // Anthropic native shape
  if (typeof usage.input_tokens === 'number' || typeof usage.output_tokens === 'number') {
    return {
      model,
      input_tokens: toInt(usage.input_tokens),
      output_tokens: toInt(usage.output_tokens),
      cached_input_tokens: toInt(usage.cache_read_input_tokens),
    }
  }

  // OpenAI / OpenRouter shape
  const details = usage.prompt_tokens_details as Record<string, unknown> | undefined
  return {
    model,
    input_tokens: toInt(usage.prompt_tokens),
    output_tokens: toInt(usage.completion_tokens),
    cached_input_tokens: toInt(details?.cached_tokens),
  }
}

function toInt(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0
}
