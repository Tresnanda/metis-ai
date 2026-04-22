import { describe, it, expect, vi, beforeEach } from 'vitest'
import { EventEmitter } from 'events'

// Mock fs/promises before importing the module under test
vi.mock('fs/promises', () => ({
  writeFile: vi.fn().mockResolvedValue(undefined),
  unlink: vi.fn().mockResolvedValue(undefined),
}))

// Build a fake process that emits events controllably
function makeMockProc() {
  const stdout = new EventEmitter()
  const stderr = new EventEmitter()
  const proc = new EventEmitter() as NodeJS.EventEmitter & {
    stdout: EventEmitter
    stderr: EventEmitter
    stdin: { write: ReturnType<typeof vi.fn>; end: ReturnType<typeof vi.fn> }
    kill: ReturnType<typeof vi.fn>
  }
  proc.stdout = stdout
  proc.stderr = stderr
  proc.stdin = { write: vi.fn(), end: vi.fn() }
  proc.kill = vi.fn()
  return proc
}

vi.mock('child_process', () => ({
  spawn: vi.fn(),
}))

import { runDenoExecutor } from './deno.executor.js'
import { spawn } from 'child_process'

const mockSpawn = spawn as ReturnType<typeof vi.fn>

// Flush enough microtask ticks for the writeFile mock promise chain to settle
// and _spawnDeno to register its event listeners on the mock proc.
async function flushMicrotasks(ticks = 5) {
  for (let i = 0; i < ticks; i++) {
    await Promise.resolve()
  }
}

describe('runDenoExecutor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('spawns deno with security flags and returns parsed output', async () => {
    const proc = makeMockProc()
    mockSpawn.mockReturnValue(proc)

    const promise = runDenoExecutor({
      code: 'output({ result: "hello" })',
      inputs: { name: 'Alice' },
      secrets: { KEY: 'secret' },
    })

    // flush microtasks so writeFile resolves and _spawnDeno registers its listeners
    await flushMicrotasks()

    proc.stdout.emit('data', Buffer.from(JSON.stringify({ output: { result: 'hello' }, error: null, logs: [] })))
    proc.emit('close', 0)

    const result = await promise

    expect(mockSpawn).toHaveBeenCalledWith('deno', expect.arrayContaining([
      'run', '--no-net', '--no-read', '--no-write', '--no-env',
    ]))
    expect(result.output).toEqual({ result: 'hello' })
    expect(result.error).toBeNull()
  })

  it('returns error when process exits with non-zero code', async () => {
    const proc = makeMockProc()
    mockSpawn.mockReturnValue(proc)

    const promise = runDenoExecutor({ code: 'throw new Error("bad")', inputs: {}, secrets: {} })
    await flushMicrotasks()

    proc.stderr.emit('data', Buffer.from('Error: bad'))
    proc.emit('close', 1)

    const result = await promise
    expect(result.output).toBeNull()
    expect(result.error).toContain('Error: bad')
  })

  it('returns timeout error and kills process after 30s', async () => {
    vi.useFakeTimers()
    const proc = makeMockProc()
    mockSpawn.mockReturnValue(proc)

    const promise = runDenoExecutor({ code: 'while(true){}', inputs: {}, secrets: {} })
    await flushMicrotasks()

    vi.advanceTimersByTime(30_001)

    const result = await promise
    expect(result.error).toContain('timed out')
    expect(proc.kill).toHaveBeenCalledWith('SIGKILL')

    vi.useRealTimers()
  })

  it('truncates stdout exceeding 1MB and returns error', async () => {
    const proc = makeMockProc()
    mockSpawn.mockReturnValue(proc)

    const promise = runDenoExecutor({ code: 'output({})', inputs: {}, secrets: {} })
    await flushMicrotasks()

    // emit 1MB + 1 byte of data
    proc.stdout.emit('data', Buffer.alloc(1024 * 1024 + 1, 'x'))
    proc.emit('close', 0)

    const result = await promise
    expect(result.output).toBeNull()
    expect(result.error).toContain('exceeded')
  })

  it('writes stdin payload with inputs and secrets', async () => {
    const proc = makeMockProc()
    mockSpawn.mockReturnValue(proc)

    const promise = runDenoExecutor({
      code: 'output({})',
      inputs: { x: 1 },
      secrets: { TOKEN: 'abc' },
    })
    await flushMicrotasks()

    proc.stdout.emit('data', Buffer.from(JSON.stringify({ output: {}, error: null, logs: [] })))
    proc.emit('close', 0)

    await promise

    const writtenPayload = JSON.parse(proc.stdin.write.mock.calls[0][0])
    expect(writtenPayload.inputs).toEqual({ x: 1 })
    expect(writtenPayload.secrets).toEqual({ TOKEN: 'abc' })
  })
})
