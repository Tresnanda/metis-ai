import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../../executor/deno.executor.js', () => ({
  runDenoExecutor: vi.fn().mockResolvedValue({ output: { result: 'js-result' }, error: null, logs: [] }),
}))

vi.mock('../../../executor/python.executor.js', () => ({
  runPythonExecutor: vi.fn().mockResolvedValue({ output: { result: 'py-result' }, error: null, logs: [] }),
}))

import { runCodeStep } from './code.step.js'
import { runDenoExecutor } from '../../../executor/deno.executor.js'
import { runPythonExecutor } from '../../../executor/python.executor.js'

const allSecrets = { STRIPE_KEY: 'sk_test', DB_URL: 'postgres://...', INTERNAL: 'hidden' }

describe('runCodeStep', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('routes js language to Deno executor', async () => {
    await runCodeStep(
      { language: 'js', code: 'output({})', secrets: [] },
      {},
      allSecrets
    )
    expect(runDenoExecutor).toHaveBeenCalledOnce()
    expect(runPythonExecutor).not.toHaveBeenCalled()
  })

  it('routes python language to Python executor', async () => {
    await runCodeStep(
      { language: 'python', code: 'output({})', secrets: [] },
      {},
      allSecrets
    )
    expect(runPythonExecutor).toHaveBeenCalledOnce()
    expect(runDenoExecutor).not.toHaveBeenCalled()
  })

  it('filters secrets to only those explicitly listed', async () => {
    await runCodeStep(
      { language: 'js', code: 'output({})', secrets: ['STRIPE_KEY'] },
      { amount: 100 },
      allSecrets
    )
    const payload = (runDenoExecutor as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(payload.secrets).toEqual({ STRIPE_KEY: 'sk_test' })
    expect(payload.secrets).not.toHaveProperty('DB_URL')
    expect(payload.secrets).not.toHaveProperty('INTERNAL')
  })

  it('passes inputs to the executor', async () => {
    await runCodeStep(
      { language: 'js', code: 'output({})', secrets: [] },
      { creator_name: 'Alice', fan_id: '42' },
      allSecrets
    )
    const payload = (runDenoExecutor as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(payload.inputs).toEqual({ creator_name: 'Alice', fan_id: '42' })
  })

  it('passes empty secrets object when none are listed', async () => {
    await runCodeStep(
      { language: 'python', code: 'output({})', secrets: [] },
      {},
      allSecrets
    )
    const payload = (runPythonExecutor as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(payload.secrets).toEqual({})
  })

  it('ignores listed secret names that do not exist in allSecrets', async () => {
    await runCodeStep(
      { language: 'js', code: 'output({})', secrets: ['STRIPE_KEY', 'NONEXISTENT'] },
      {},
      allSecrets
    )
    const payload = (runDenoExecutor as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(payload.secrets).toEqual({ STRIPE_KEY: 'sk_test' })
    expect(payload.secrets).not.toHaveProperty('NONEXISTENT')
  })
})
