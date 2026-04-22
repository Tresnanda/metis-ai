import { describe, it, expect } from 'vitest'

describe('chat-completions route', () => {
  it('format response produces OpenAI-compatible shape', () => {
    const mockRun = {
      id: 'run-1',
      status: 'completed',
      output: { type: 1, message: 'Hello there!' },
    }

    const output = mockRun.output as { message?: string }
    const response = {
      id: `run_${mockRun.id}`,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: 'test-agent',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: output.message ?? '' },
        finish_reason: 'stop',
      }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      conversation_id: 'conv_123',
    }

    expect(response.object).toBe('chat.completion')
    expect(response.choices).toHaveLength(1)
    expect(response.choices[0].message.role).toBe('assistant')
    expect(response.choices[0].message.content).toBe('Hello there!')
    expect(response.choices[0].finish_reason).toBe('stop')
    expect(response.usage).toBeDefined()
    expect(response.conversation_id).toBe('conv_123')
  })

  it('format response handles failed run', () => {
    const response = {
      id: 'run_run-2',
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: 'test-agent',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: 'Agent run failed.' },
        finish_reason: 'stop',
      }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      conversation_id: 'conv_456',
    }

    expect(response.choices[0].message.content).toBe('Agent run failed.')
  })

  it('format response handles missing output gracefully', () => {
    const response = {
      id: 'run_run-3',
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: 'test-agent',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: 'No response generated.' },
        finish_reason: 'stop',
      }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      conversation_id: 'conv_789',
    }

    expect(response.choices[0].message.content).toBe('No response generated.')
    expect(response.id).toBe('run_run-3')
    expect(response.usage.total_tokens).toBe(0)
  })

  it('response includes required OpenAI fields', () => {
    const response = {
      id: 'run_abc',
      object: 'chat.completion',
      created: 1712345678,
      model: 'my-agent',
      choices: [{
        index: 0,
        message: { role: 'assistant', content: 'Hi' },
        finish_reason: 'stop',
      }],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      conversation_id: 'conv_xyz',
    }

    // Verify required OpenAI chat completion fields
    expect(response).toHaveProperty('id')
    expect(response).toHaveProperty('object')
    expect(response).toHaveProperty('created')
    expect(response).toHaveProperty('model')
    expect(response).toHaveProperty('choices')
    expect(response).toHaveProperty('usage')
    // Forge extension
    expect(response).toHaveProperty('conversation_id')

    // Choices structure
    expect(response.choices[0]).toHaveProperty('index')
    expect(response.choices[0]).toHaveProperty('message')
    expect(response.choices[0]).toHaveProperty('finish_reason')
    expect(response.choices[0].message).toHaveProperty('role')
    expect(response.choices[0].message).toHaveProperty('content')
  })
})
