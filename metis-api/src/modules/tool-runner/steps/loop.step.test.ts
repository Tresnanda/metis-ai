import { describe, it, expect } from 'vitest'
import { resolveValue } from './llm.step.js'
import type { StepContext } from '../../../types.js'

describe('resolveValue', () => {
  const ctx: StepContext = {
    steps: { fetch_users: ['alice', 'bob', 'carol'] },
    secrets: {},
    params: {},
  }

  it('resolves {{steps.fetch_users}} to the array', () => {
    expect(resolveValue('{{steps.fetch_users}}', ctx)).toEqual(['alice', 'bob', 'carol'])
  })

  it('resolves steps.fetch_users (no braces) to the array', () => {
    expect(resolveValue('steps.fetch_users', ctx)).toEqual(['alice', 'bob', 'carol'])
  })

  it('returns undefined for unknown path', () => {
    expect(resolveValue('steps.missing', ctx)).toBeUndefined()
  })
})
