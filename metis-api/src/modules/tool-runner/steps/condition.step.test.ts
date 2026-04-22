import { describe, it, expect } from 'vitest'
import { ToolRunner } from '../tool-runner.js'
import type { Step, StepContext } from '../../../types.js'

const ctx: StepContext = {
  steps: { check: { status: 'active', score: 90 } },
  secrets: {},
  params: {},
}
const agentDefaults = { model: 'openai/gpt-4o-mini', temperature: 0 }

describe('CONDITION_STEP simple mode', () => {
  const runner = new ToolRunner()

  it('takes true branch when == matches', async () => {
    const step: Step = {
      name: 'branch',
      type: 'CONDITION_STEP',
      config: {
        mode: 'simple',
        expression: '{{steps.check.status}} == "active"',
        true_steps: [{ name: 'yes', type: 'TRANSFORM_STEP', config: { output: { result: 'yes' } } }],
        false_steps: [{ name: 'no', type: 'TRANSFORM_STEP', config: { output: { result: 'no' } } }],
      },
    }
    const result = await (runner as unknown as { runStep: (s: Step, m: unknown[], c: StepContext, d: unknown) => Promise<unknown> }).runStep(step, [], ctx, agentDefaults) as { branch: string; result: { result: string } }
    expect(result.branch).toBe('true')
    expect(result.result.result).toBe('yes')
  })

  it('takes false branch when == does not match', async () => {
    const step: Step = {
      name: 'branch',
      type: 'CONDITION_STEP',
      config: {
        mode: 'simple',
        expression: '{{steps.check.status}} == "inactive"',
        true_steps: [{ name: 'yes', type: 'TRANSFORM_STEP', config: { output: { result: 'yes' } } }],
        false_steps: [{ name: 'no', type: 'TRANSFORM_STEP', config: { output: { result: 'no' } } }],
      },
    }
    const result = await (runner as unknown as { runStep: (s: Step, m: unknown[], c: StepContext, d: unknown) => Promise<unknown> }).runStep(step, [], ctx, agentDefaults) as { branch: string }
    expect(result.branch).toBe('false')
  })

  it('evaluates > operator', async () => {
    const step: Step = {
      name: 'branch',
      type: 'CONDITION_STEP',
      config: {
        mode: 'simple',
        expression: '{{steps.check.score}} > 80',
        true_steps: [],
        false_steps: [],
      },
    }
    const result = await (runner as unknown as { runStep: (s: Step, m: unknown[], c: StepContext, d: unknown) => Promise<unknown> }).runStep(step, [], ctx, agentDefaults) as { branch: string }
    expect(result.branch).toBe('true')
  })
})

describe('CONDITION_STEP advanced mode', () => {
  const runner = new ToolRunner()

  it('evaluates JS expression', async () => {
    const step: Step = {
      name: 'branch',
      type: 'CONDITION_STEP',
      config: {
        mode: 'advanced',
        js_expression: "steps.check.status === 'active' && steps.check.score > 80",
        true_steps: [],
        false_steps: [],
      },
    }
    const result = await (runner as unknown as { runStep: (s: Step, m: unknown[], c: StepContext, d: unknown) => Promise<unknown> }).runStep(step, [], ctx, agentDefaults) as { branch: string }
    expect(result.branch).toBe('true')
  })

  it('returns false on JS error', async () => {
    const step: Step = {
      name: 'branch',
      type: 'CONDITION_STEP',
      config: {
        mode: 'advanced',
        js_expression: 'this will throw (',
        true_steps: [],
        false_steps: [],
      },
    }
    const result = await (runner as unknown as { runStep: (s: Step, m: unknown[], c: StepContext, d: unknown) => Promise<unknown> }).runStep(step, [], ctx, agentDefaults) as { branch: string }
    expect(result.branch).toBe('false')
  })
})

describe('LOOP_STEP', () => {
  const runner = new ToolRunner()

  it('iterates over array and returns results array', async () => {
    const ctxWithArray: StepContext = {
      steps: { items: ['a', 'b', 'c'] },
      secrets: {},
      params: {},
    }
    const step: Step = {
      name: 'loop',
      type: 'LOOP_STEP',
      config: {
        array: '{{steps.items}}',
        steps: [{ name: 'out', type: 'TRANSFORM_STEP', config: { output: { val: '{{params.item}}' } } }],
      },
    }
    const result = await (runner as unknown as { runStep: (s: Step, m: unknown[], c: StepContext, d: unknown) => Promise<unknown> }).runStep(step, [], ctxWithArray, agentDefaults) as { results: Array<{ val: string }> }
    expect(result.results).toHaveLength(3)
    expect(result.results[0].val).toBe('a')
    expect(result.results[2].val).toBe('c')
  })

  it('throws when array expression does not resolve to array', async () => {
    const step: Step = {
      name: 'loop',
      type: 'LOOP_STEP',
      config: {
        array: '{{steps.missing}}',
        steps: [],
      },
    }
    await expect(
      (runner as unknown as { runStep: (s: Step, m: unknown[], c: StepContext, d: unknown) => Promise<unknown> }).runStep(step, [], ctx, agentDefaults)
    ).rejects.toThrow('did not resolve to an array')
  })
})
