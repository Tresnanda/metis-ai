import { describe, it, expect } from 'vitest'
import { validateOutput, correctionPrompt } from './output-validator.js'

describe('validateOutput', () => {
  it('returns valid for output matching schema', () => {
    const schema = {
      type: 'object',
      required: ['message'],
      properties: { message: { type: 'string' } },
    }
    const result = validateOutput('{"message":"hello"}', schema)
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  it('strips markdown fences before parsing', () => {
    const schema = {
      type: 'object',
      required: ['message'],
      properties: { message: { type: 'string' } },
    }
    const result = validateOutput('```json\n{"message":"hi"}\n```', schema)
    expect(result.valid).toBe(true)
  })

  it('returns invalid when required field is missing', () => {
    const schema = {
      type: 'object',
      required: ['message', 'type'],
      properties: {
        message: { type: 'string' },
        type: { type: 'number' },
      },
    }
    const result = validateOutput('{"message":"hi"}', schema)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('type'))).toBe(true)
  })

  it('returns invalid for non-JSON output', () => {
    const result = validateOutput('plain text', { type: 'object' })
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('not valid JSON')
  })
})

describe('correctionPrompt', () => {
  it('includes error messages in the correction prompt', () => {
    const prompt = correctionPrompt(['must have required property type'])
    expect(prompt).toContain('must have required property type')
    expect(prompt).toContain('JSON')
  })
})
