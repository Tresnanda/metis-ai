import { spawn } from 'child_process'
import { writeFile, unlink } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { randomUUID } from 'crypto'

const MAX_STDOUT_BYTES = 1024 * 1024 // 1MB
const TIMEOUT_MS = 30_000

export interface CodeExecutorPayload {
  code: string
  inputs: Record<string, unknown>
  secrets: Record<string, string>
}

export interface CodeExecutorResult {
  output: Record<string, unknown> | null
  error: string | null
  logs: string[]
}

function buildDenoScript(code: string): string {
  return `
const __raw = await new Response(Deno.stdin.readable).text();
const __payload = JSON.parse(__raw);
const inputs = __payload.inputs;
const secrets = __payload.secrets;
let __result = null;
const output = (val) => { __result = val; };

${code}

Deno.stdout.writeSync(new TextEncoder().encode(
  JSON.stringify({ output: __result, error: null, logs: [] })
));
`
}

export async function runDenoExecutor(payload: CodeExecutorPayload): Promise<CodeExecutorResult> {
  const tmpFile = join(tmpdir(), `metis-deno-${randomUUID()}.ts`)
  await writeFile(tmpFile, buildDenoScript(payload.code), 'utf-8')

  try {
    return await _spawnDeno(tmpFile, payload)
  } finally {
    await unlink(tmpFile).catch(() => undefined)
  }
}

function _spawnDeno(tmpFile: string, payload: CodeExecutorPayload): Promise<CodeExecutorResult> {
  return new Promise((resolve) => {
    const proc = spawn('deno', [
      'run',
      '--no-net',
      '--no-read',
      '--no-write',
      '--no-env',
      '--v8-flags=--max-old-space-size=256',
      tmpFile,
    ])

    let stdoutBytes = 0
    let stdoutExceeded = false
    let stdout = ''
    const logs: string[] = []
    let settled = false

    const timer = setTimeout(() => {
      proc.kill('SIGKILL')
      if (!settled) {
        settled = true
        resolve({ output: null, error: 'Code step timed out after 30s', logs })
      }
      clearTimeout(timer)
    }, TIMEOUT_MS)

    proc.stdout.on('data', (chunk: Buffer) => {
      stdoutBytes += chunk.length
      if (stdoutBytes > MAX_STDOUT_BYTES) {
        stdoutExceeded = true
      } else {
        stdout += chunk.toString()
      }
    })

    proc.stderr.on('data', (chunk: Buffer) => {
      logs.push(chunk.toString().trimEnd())
    })

    proc.stdin.write(JSON.stringify({ inputs: payload.inputs, secrets: payload.secrets }))
    proc.stdin.end()

    proc.on('close', (code) => {
      if (settled) {
        return
      }
      settled = true

      if (stdoutExceeded) {
        resolve({ output: null, error: 'Stdout exceeded 1MB limit', logs })
        return
      }

      if (code !== 0) {
        resolve({ output: null, error: logs.join('\n') || `Process exited with code ${code}`, logs })
        return
      }

      try {
        const parsed = JSON.parse(stdout.trim()) as CodeExecutorResult
        resolve({ output: parsed.output, error: parsed.error, logs: parsed.logs ?? logs })
      } catch {
        resolve({ output: null, error: 'Failed to parse executor output as JSON', logs })
      }
    })

    proc.on('error', (err: Error) => {
      if (!settled) {
        settled = true
        resolve({ output: null, error: err.message, logs })
      }
    })
  })
}
