import { runDenoExecutor, type CodeExecutorPayload, type CodeExecutorResult } from '../../../executor/deno.executor.js'
import { runPythonExecutor } from '../../../executor/python.executor.js'

export interface CodeStepConfig {
  language: 'js' | 'python'
  code: string
  secrets: string[]
}

export async function runCodeStep(
  config: CodeStepConfig,
  inputs: Record<string, unknown>,
  allSecrets: Record<string, string>
): Promise<CodeExecutorResult> {
  const filteredSecrets: Record<string, string> = {}
  for (const name of config.secrets ?? []) {
    if (name in allSecrets) {
      filteredSecrets[name] = allSecrets[name]
    }
  }

  const payload: CodeExecutorPayload = {
    code: config.code,
    inputs,
    secrets: filteredSecrets,
  }

  if (config.language === 'python') {
    return runPythonExecutor(payload)
  }
  return runDenoExecutor(payload)
}
