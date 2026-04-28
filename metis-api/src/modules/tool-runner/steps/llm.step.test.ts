import { describe, it, expect, vi, beforeEach } from 'vitest'

import { runLLMStep, interpolate } from './llm.step.js'
import type { StepContext } from '../../../types.js'

const baseContext: StepContext = { steps: {}, secrets: {}, params: { creator_name: 'Alice' } }

describe('interpolate', () => {
  it('replaces {{params.key}} with value', () => {
    expect(interpolate('Hello {{params.creator_name}}', baseContext)).toBe('Hello Alice')
  })

  it('replaces {{steps.step1.output.text}} with nested value', () => {
    const ctx: StepContext = { steps: { step1: { output: { text: 'result' } } }, secrets: {}, params: {} }
    expect(interpolate('{{steps.step1.output.text}}', ctx)).toBe('result')
  })

  it('leaves unknown references unchanged', () => {
    expect(interpolate('{{params.missing}}', baseContext)).toBe('{{params.missing}}')
  })
})

describe('runLLMStep', () => {
  beforeEach(() => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: '{"type":1,"message":"hey"}' } }],
        model: 'anthropic/claude-sonnet-4-6',
        usage: { prompt_tokens: 100, completion_tokens: 20 }
      })
    })
  })

  it('calls default LLM endpoint with correct model and messages', async () => {
    const messages = [{ role: 'system', content: 'You are X' }, { role: 'user', content: 'hi' }]
    const result = await runLLMStep({}, messages, 'anthropic/claude-sonnet-4-6', 0, baseContext, 'sk-or-test')

    expect(global.fetch).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ 'Authorization': 'Bearer sk-or-test' }),
        body: expect.stringContaining('"model":"anthropic/claude-sonnet-4-6"')
      })
    )
    expect(result.content).toBe('{"type":1,"message":"hey"}')
  })

  it('throws when no API key is provided', async () => {
    await expect(
      runLLMStep({}, [{ role: 'user', content: 'hi' }], 'anthropic/claude-sonnet-4-6', 0, baseContext)
    ).rejects.toThrow('No LLM API key provided')
  })

  it('throws on non-ok response', async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 429, text: async () => 'rate limited' })
    await expect(
      runLLMStep({}, [{ role: 'user', content: 'hi' }], 'anthropic/claude-sonnet-4-6', 0, baseContext, 'sk-or-test')
    ).rejects.toThrow('LLM provider error 429')
  })

  it('uses provider base_url when configured', async () => {
    await runLLMStep(
      { prompt: 'Hello provider' },
      [],
      'openai/gpt-4.1',
      0,
      baseContext,
      'sk-test',
      { base_url: 'https://api.openai.com/v1' },
    )
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.openai.com/v1/chat/completions',
      expect.any(Object),
    )
  })

  it('sends multimodal content when images are configured', async () => {
    const ctx: StepContext = { steps: {}, secrets: {}, params: { thumbnail_url: 'https://example.com/img.jpg' } }
    await runLLMStep(
      { prompt: 'Describe this image', images: ['{{params.thumbnail_url}}'] },
      [],
      'google/gemini-2.5-flash',
      0,
      ctx,
      'sk-or-test'
    )
    const body = JSON.parse((global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    const userMsg = body.messages[0]
    expect(userMsg.role).toBe('user')
    expect(Array.isArray(userMsg.content)).toBe(true)
    expect(userMsg.content).toContainEqual({ type: 'image_url', image_url: { url: 'https://example.com/img.jpg' } })
    expect(userMsg.content).toContainEqual({ type: 'text', text: 'Describe this image' })
  })

  it('skips images with unresolved template expressions', async () => {
    const ctx: StepContext = { steps: {}, secrets: {}, params: {} }
    await runLLMStep(
      { prompt: 'Hello', images: ['{{params.missing_url}}'] },
      [],
      'google/gemini-2.5-flash',
      0,
      ctx,
      'sk-or-test'
    )
    const body = JSON.parse((global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    const userMsg = body.messages[0]
    // Unresolved → filtered out → plain text message
    expect(typeof userMsg.content).toBe('string')
    expect(userMsg.content).toBe('Hello')
  })

  it('overrides system prompt when config.system_prompt is set', async () => {
    const messages = [{ role: 'user', content: 'hi' }]
    await runLLMStep(
      { system_prompt: 'Custom system for {{params.creator_name}}' },
      messages,
      'anthropic/claude-sonnet-4-6',
      0,
      baseContext,
      'sk-or-test'
    )
    const body = JSON.parse((global.fetch as ReturnType<typeof vi.fn>).mock.calls[0][1].body)
    expect(body.messages[0]).toEqual({ role: 'system', content: 'Custom system for Alice' })
  })
})

describe('runLLMWithTools', () => {
  it('returns content and null tool_calls when LLM gives final answer', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{ message: { content: 'final answer', tool_calls: undefined } }],
        model: 'claude-sonnet',
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      }),
    }))

    const { runLLMWithTools } = await import('./llm.step.js')
    const result = await runLLMWithTools(
      [{ role: 'user', content: 'hi' }],
      'anthropic/claude-sonnet-4-6',
      0,
      [],
      'sk-or-test'
    )
    expect(result.content).toBe('final answer')
    expect(result.tool_calls).toBeNull()
  })

  it('returns tool_calls when LLM wants to call a tool', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: null,
            tool_calls: [{
              id: 'call_1',
              type: 'function',
              function: { name: 'search', arguments: '{"query":"test"}' },
            }],
          },
        }],
        model: 'claude-sonnet',
        usage: { prompt_tokens: 20, completion_tokens: 8 },
      }),
    }))

    const { runLLMWithTools } = await import('./llm.step.js')
    const result = await runLLMWithTools(
      [{ role: 'user', content: 'search for test' }],
      'anthropic/claude-sonnet-4-6',
      0,
      [{ type: 'function', function: { name: 'search', description: 'search tool', parameters: {} } }],
      'sk-or-test'
    )
    expect(result.content).toBeNull()
    expect(result.tool_calls).toHaveLength(1)
    expect(result.tool_calls![0].function.name).toBe('search')
  })
})
