import { describe, it, expect } from 'vitest'
import { extractUsage } from './usage-extractor.js'

describe('extractUsage', () => {
  it('extracts from OpenAI / OpenRouter shape (prompt_tokens / completion_tokens)', () => {
    const raw = {
      model: 'openai/gpt-4o',
      usage: {
        prompt_tokens: 100,
        completion_tokens: 40,
        prompt_tokens_details: { cached_tokens: 30 },
      },
    }
    expect(extractUsage(raw, 'openai/gpt-4o')).toEqual({
      model: 'openai/gpt-4o',
      input_tokens: 100,
      output_tokens: 40,
      cached_input_tokens: 30,
    })
  })

  it('extracts from Anthropic native shape (input_tokens / output_tokens)', () => {
    const raw = {
      model: 'anthropic/claude-sonnet-4-6',
      usage: {
        input_tokens: 3700,
        output_tokens: 80,
        cache_read_input_tokens: 1200,
        cache_creation_input_tokens: 300,
      },
    }
    expect(extractUsage(raw, 'anthropic/claude-sonnet-4-6')).toEqual({
      model: 'anthropic/claude-sonnet-4-6',
      input_tokens: 3700,
      output_tokens: 80,
      // cached_input_tokens surfaces *read* from cache (the billable discount).
      cached_input_tokens: 1200,
    })
  })

  it('extracts from Google Gemini shape (usageMetadata)', () => {
    const raw = {
      model: 'google/gemini-2.5-flash',
      usageMetadata: {
        promptTokenCount: 3700,
        candidatesTokenCount: 80,
        cachedContentTokenCount: 1000,
      },
    }
    expect(extractUsage(raw, 'google/gemini-2.5-flash')).toEqual({
      model: 'google/gemini-2.5-flash',
      input_tokens: 3700,
      output_tokens: 80,
      cached_input_tokens: 1000,
    })
  })

  it('returns zeros (not null) when response lacks any usage fields', () => {
    expect(extractUsage({ model: 'x' }, 'x')).toEqual({
      model: 'x',
      input_tokens: 0,
      output_tokens: 0,
      cached_input_tokens: 0,
    })
  })

  it('prefers the model from the response body over the fallback when present', () => {
    const raw = {
      model: 'anthropic/claude-sonnet-4-6',
      usage: { prompt_tokens: 10, completion_tokens: 5 },
    }
    expect(extractUsage(raw, 'fallback-model').model).toBe('anthropic/claude-sonnet-4-6')
  })

  it('falls back to the fallback model when response has no model field', () => {
    const raw = { usage: { prompt_tokens: 10, completion_tokens: 5 } }
    expect(extractUsage(raw, 'fallback-model').model).toBe('fallback-model')
  })
})
