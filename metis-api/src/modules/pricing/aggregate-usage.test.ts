import { describe, it, expect } from 'vitest'
import { aggregateTraceUsage } from './aggregate-usage.js'
import type { TraceEntry } from '../../types.js'

const entry = (usage?: Partial<TraceEntry['usage']>): TraceEntry => ({
  step_name: 'llm',
  step_type: 'LLM_STEP',
  input: null,
  output: null,
  duration_ms: 10,
  timestamp: new Date().toISOString(),
  usage: usage as TraceEntry['usage'],
})

describe('aggregateTraceUsage', () => {
  it('returns zeroed usage for empty trace', () => {
    expect(aggregateTraceUsage([])).toEqual({
      input_tokens: 0,
      output_tokens: 0,
      cached_input_tokens: 0,
      cost_usd: 0,
      pricing_model_version: null,
    })
  })

  it('sums tokens and costs across LLM_STEP entries', () => {
    const trace: TraceEntry[] = [
      entry({
        model: 'google/gemini-2.5-flash',
        input_tokens: 100,
        output_tokens: 20,
        cached_input_tokens: 10,
        cost_usd: 0.0001,
        pricing_model_version: '2026-04-20',
      }),
      entry({
        model: 'google/gemini-2.5-flash',
        input_tokens: 200,
        output_tokens: 30,
        cached_input_tokens: 0,
        cost_usd: 0.0002,
        pricing_model_version: '2026-04-20',
      }),
    ]
    const result = aggregateTraceUsage(trace)
    expect(result.input_tokens).toBe(300)
    expect(result.output_tokens).toBe(50)
    expect(result.cached_input_tokens).toBe(10)
    expect(result.cost_usd).toBeCloseTo(0.0003, 8)
    expect(result.pricing_model_version).toBe('2026-04-20')
  })

  it('ignores entries without usage', () => {
    const trace: TraceEntry[] = [
      entry({
        model: 'google/gemini-2.5-flash',
        input_tokens: 10,
        output_tokens: 5,
        cached_input_tokens: 0,
        cost_usd: 0.00001,
        pricing_model_version: '2026-04-20',
      }),
      {
        step_name: 'api_call',
        step_type: 'API_STEP',
        input: null,
        output: null,
        duration_ms: 5,
        timestamp: new Date().toISOString(),
      },
    ]
    const result = aggregateTraceUsage(trace)
    expect(result.input_tokens).toBe(10)
    expect(result.output_tokens).toBe(5)
  })

  it('propagates null cost_usd when any priced entry is null (unknown model seen)', () => {
    const trace: TraceEntry[] = [
      entry({
        model: 'google/gemini-2.5-flash',
        input_tokens: 10,
        output_tokens: 5,
        cached_input_tokens: 0,
        cost_usd: 0.00001,
        pricing_model_version: '2026-04-20',
      }),
      entry({
        model: 'unknown/x',
        input_tokens: 10,
        output_tokens: 5,
        cached_input_tokens: 0,
        cost_usd: null,
        pricing_model_version: '2026-04-20',
      }),
    ]
    const result = aggregateTraceUsage(trace)
    expect(result.input_tokens).toBe(20)
    expect(result.cost_usd).toBeNull()
  })
})
