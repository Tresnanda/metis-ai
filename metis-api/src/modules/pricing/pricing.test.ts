import { describe, it, expect, vi } from 'vitest'
import { computeCostUsd, PRICING_PER_1M, PRICING_MODEL_VERSION } from './pricing.js'

describe('PRICING_PER_1M', () => {
  it('includes the five launch models', () => {
    expect(PRICING_PER_1M['google/gemini-2.5-flash']).toBeDefined()
    expect(PRICING_PER_1M['google/gemini-2.5-pro']).toBeDefined()
    expect(PRICING_PER_1M['anthropic/claude-haiku-4-5']).toBeDefined()
    expect(PRICING_PER_1M['anthropic/claude-sonnet-4-6']).toBeDefined()
    expect(PRICING_PER_1M['anthropic/claude-opus-4-7']).toBeDefined()
  })

  it('exports a stable PRICING_MODEL_VERSION date string', () => {
    expect(PRICING_MODEL_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('computeCostUsd', () => {
  it('computes cost for Gemini Flash with no cached tokens', () => {
    // 10,000 input @ $0.30/1M + 500 output @ $2.50/1M
    // = (10000 * 0.30 + 500 * 2.50) / 1_000_000
    // = (3000 + 1250) / 1_000_000 = 0.00425
    const cost = computeCostUsd({
      model: 'google/gemini-2.5-flash',
      input_tokens: 10_000,
      output_tokens: 500,
      cached_input_tokens: 0,
    })
    expect(cost).toBeCloseTo(0.00425, 8)
  })

  it('computes cost for Anthropic with cached tokens priced at cache rate', () => {
    // claude-sonnet-4-6: input $3, output $15, cached_input $0.30 per 1M
    // 5000 input total, 1000 cached → 4000 uncached
    // = (4000 * 3 + 1000 * 0.30 + 200 * 15) / 1_000_000
    // = (12000 + 300 + 3000) / 1_000_000 = 0.0153
    const cost = computeCostUsd({
      model: 'anthropic/claude-sonnet-4-6',
      input_tokens: 5_000,
      output_tokens: 200,
      cached_input_tokens: 1_000,
    })
    expect(cost).toBeCloseTo(0.0153, 8)
  })

  it('returns null and warns when model is unknown', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const cost = computeCostUsd({
      model: 'unknown/model-x',
      input_tokens: 100,
      output_tokens: 50,
      cached_input_tokens: 0,
    })
    expect(cost).toBeNull()
    warn.mockRestore()
  })

  it('treats a missing cached_input_tokens as zero', () => {
    const cost = computeCostUsd({
      model: 'google/gemini-2.5-flash',
      input_tokens: 1_000,
      output_tokens: 0,
      cached_input_tokens: undefined as unknown as number,
    })
    // 1000 * 0.30 / 1_000_000 = 0.0003
    expect(cost).toBeCloseTo(0.0003, 8)
  })

  it('guards against cached_input_tokens > input_tokens (clamps uncached to 0)', () => {
    // If a provider ever reports cached > total, uncached must not go negative.
    // uncached = max(0, 100 - 500) = 0; cached = 500
    // = (0 * 0.30 + 500 * 0.075 + 0) / 1_000_000
    const cost = computeCostUsd({
      model: 'google/gemini-2.5-flash',
      input_tokens: 100,
      output_tokens: 0,
      cached_input_tokens: 500,
    })
    expect(cost).toBeCloseTo(0.0000375, 10)
  })
})
