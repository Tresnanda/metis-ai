import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../config.js', () => ({
  getConfig: () => ({ PYTHON_EXECUTOR_URL: 'http://python-executor:8001' })
}))

import { runPythonExecutor } from './python.executor.js'

describe('runPythonExecutor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls POST /run on the sidecar and returns result', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ output: { result: 'ok' }, error: null, logs: [] }),
    })

    const result = await runPythonExecutor({
      code: 'output({"result": "ok"})',
      inputs: { x: 1 },
      secrets: { KEY: 'secret' },
    })

    expect(global.fetch).toHaveBeenCalledWith(
      'http://python-executor:8001/run',
      expect.objectContaining({ method: 'POST' })
    )
    expect(result.output).toEqual({ result: 'ok' })
    expect(result.error).toBeNull()
  })

  it('returns error when sidecar responds with non-ok status', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => 'internal error',
    })

    const result = await runPythonExecutor({ code: '', inputs: {}, secrets: {} })
    expect(result.output).toBeNull()
    expect(result.error).toContain('500')
  })

  it('returns error on network failure', async () => {
    global.fetch = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'))

    const result = await runPythonExecutor({ code: '', inputs: {}, secrets: {} })
    expect(result.output).toBeNull()
    expect(result.error).toContain('ECONNREFUSED')
  })
})
