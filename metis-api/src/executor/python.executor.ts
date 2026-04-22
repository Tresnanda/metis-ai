import { getConfig } from '../config.js'
import type { CodeExecutorPayload, CodeExecutorResult } from './deno.executor.js'

export async function runPythonExecutor(payload: CodeExecutorPayload): Promise<CodeExecutorResult> {
  const { PYTHON_EXECUTOR_URL } = getConfig()

  let res: Response
  try {
    res = await fetch(`${PYTHON_EXECUTOR_URL}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch (err) {
    return { output: null, error: (err as Error).message, logs: [] }
  }

  if (!res.ok) {
    const text = await res.text()
    return { output: null, error: `Python executor error ${res.status}: ${text}`, logs: [] }
  }

  return res.json() as Promise<CodeExecutorResult>
}
