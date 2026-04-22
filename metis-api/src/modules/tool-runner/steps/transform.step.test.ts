import { describe, it, expect } from 'vitest'
import { runTransformStep } from './transform.step.js'
import type { StepContext } from '../../../types.js'

const ctx: StepContext = {
  steps: { llm: { content: 'hello world', tokens: 42 } },
  secrets: {},
  params: { user: 'Alice' },
}

describe('runTransformStep', () => {
  it('maps step output values into a new object shape', () => {
    const result = runTransformStep(
      { output: { text: '{{steps.llm.content}}', count: '{{steps.llm.tokens}}' } },
      ctx
    )
    expect(result).toEqual({ text: 'hello world', count: '42' })
  })

  it('returns unreplaced placeholder for unknown paths', () => {
    const result = runTransformStep(
      { output: { x: '{{steps.missing.field}}' } },
      ctx
    )
    expect(result).toEqual({ x: '{{steps.missing.field}}' })
  })

  it('handles nested output objects', () => {
    const result = runTransformStep(
      { output: { nested: { greeting: 'Hello {{params.user}}' } } },
      ctx
    )
    expect(result).toEqual({ nested: { greeting: 'Hello Alice' } })
  })
})
