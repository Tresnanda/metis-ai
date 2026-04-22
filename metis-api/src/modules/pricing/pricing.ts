import pino from 'pino'

const logger = pino({ name: 'metis:pricing' })

/**
 * BUMP PRICING_MODEL_VERSION whenever PRICING_PER_1M changes so historical rows
 * stay interpretable. Use an ISO date (YYYY-MM-DD).
 */
export const PRICING_MODEL_VERSION = '2026-04-20'

export interface ModelPricing {
  input: number
  output: number
  cached_input: number
}

/**
 * USD per 1,000,000 tokens. Keys are OpenRouter model slugs.
 *
 * When adding a new entry, confirm the numbers against provider docs and bump
 * PRICING_MODEL_VERSION above.
 */
export const PRICING_PER_1M: Record<string, ModelPricing> = {
  'google/gemini-2.5-flash': { input: 0.30, output: 2.50, cached_input: 0.075 },
  'google/gemini-2.5-pro': { input: 1.25, output: 10.00, cached_input: 0.31 },
  'anthropic/claude-haiku-4-5': { input: 0.80, output: 4.00, cached_input: 0.08 },
  'anthropic/claude-sonnet-4-6': { input: 3.00, output: 15.00, cached_input: 0.30 },
  'anthropic/claude-opus-4-7': { input: 15.00, output: 75.00, cached_input: 1.50 },
}

export interface ComputeCostInput {
  model: string
  input_tokens: number
  output_tokens: number
  cached_input_tokens: number
}

/**
 * Pure function. Returns USD cost for a single LLM call, or null if the model
 * has no entry in PRICING_PER_1M (a warning is logged).
 */
export function computeCostUsd(input: ComputeCostInput): number | null {
  const pricing = PRICING_PER_1M[input.model]
  if (!pricing) {
    logger.warn({ model: input.model }, `Unknown model for pricing: ${input.model}`)
    return null
  }
  const cached = Math.max(0, input.cached_input_tokens ?? 0)
  const uncachedInput = Math.max(0, input.input_tokens - cached)
  const output = Math.max(0, input.output_tokens)
  return (
    uncachedInput * pricing.input +
    cached * pricing.cached_input +
    output * pricing.output
  ) / 1_000_000
}
