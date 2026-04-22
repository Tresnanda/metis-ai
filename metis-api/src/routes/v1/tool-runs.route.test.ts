import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import Fastify from 'fastify'
import { registerToolRunRoutes } from './tool-runs.route.js'

// Mock getDb
vi.mock('../../db/client.js', () => ({
  getDb: vi.fn(),
}))

// Mock ToolRunner
vi.mock('../../modules/tool-runner/tool-runner.js', () => ({
  ToolRunner: vi.fn().mockImplementation(() => ({
    runStep: vi.fn().mockResolvedValue({ result: 'ok' }),
  })),
}))

// Mock SecretsService
vi.mock('../../modules/secrets/secrets.service.js', () => ({
  SecretsService: vi.fn().mockImplementation(() => ({
    getSecrets: vi.fn().mockResolvedValue({}),
  })),
}))

import { getDb } from '../../db/client.js'

const makeDb = (tool: unknown, runId: string) => {
  const updateFn = vi.fn().mockReturnValue({
    eq: vi.fn().mockResolvedValue({ error: null }),
  })
  return {
    from: vi.fn((table: string) => {
      if (table === 'tools') return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: tool, error: null }),
      }
      if (table === 'tool_runs') return {
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { id: runId }, error: null }),
        update: updateFn,
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      }
      return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis() }
    }),
  }
}

// Helper to add project_id decoration (simulates auth middleware)
async function buildApp() {
  const app = Fastify()
  app.decorateRequest('project_id', 'proj-1')
  await registerToolRunRoutes(app)
  return app
}

describe('POST /api/v1/tools/:id/runs', () => {
  let app: ReturnType<typeof Fastify>

  beforeEach(async () => {
    app = await buildApp()
  })

  afterEach(async () => {
    await app.close()
  })

  it('returns 404 when tool not found', async () => {
    vi.mocked(getDb).mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: new Error('not found') }),
      })),
    } as never)

    const res = await app.inject({ method: 'POST', url: '/api/v1/tools/bad-id/runs', payload: {} })
    expect(res.statusCode).toBe(404)
  })

  it('runs tool and returns run_id with completed status', async () => {
    const mockTool = {
      id: 'tool-1',
      project_id: 'proj-1',
      steps: [{ name: 'step1', type: 'TRANSFORM_STEP', config: { output: { result: 'done' } } }],
    }
    vi.mocked(getDb).mockReturnValue(makeDb(mockTool, 'run-123') as never)

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/tools/tool-1/runs',
      payload: { params: { key: 'val' }, triggered_by: 'api' },
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.data.run_id).toBe('run-123')
    expect(body.data.status).toBe('completed')
  })

  it('returns 422 when a step throws', async () => {
    const { ToolRunner } = await import('../../modules/tool-runner/tool-runner.js')
    vi.mocked(ToolRunner).mockImplementationOnce(() => ({
      runStep: vi.fn().mockRejectedValue(new Error('step blew up')),
    }) as never)

    const mockTool = {
      id: 'tool-1',
      project_id: 'proj-1',
      steps: [{ name: 'step1', type: 'LLM_STEP', config: {} }],
    }
    vi.mocked(getDb).mockReturnValue(makeDb(mockTool, 'run-fail') as never)

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/tools/tool-1/runs',
      payload: { params: {} },
    })
    expect(res.statusCode).toBe(422)
    const body = JSON.parse(res.body)
    expect(body.data.status).toBe('failed')
    expect(body.data.error).toBe('step blew up')
    expect(body.data.run_id).toBe('run-fail')
  })
})

describe('GET /api/v1/tool-runs', () => {
  let app: ReturnType<typeof Fastify>

  beforeEach(async () => {
    app = await buildApp()
  })

  afterEach(async () => {
    await app.close()
  })

  it('returns list of tool runs', async () => {
    const mockRuns = [{ id: 'r1', tool_id: 't1', status: 'completed' }]
    vi.mocked(getDb).mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: mockRuns, error: null }),
      })),
    } as never)

    const res = await app.inject({ method: 'GET', url: '/api/v1/tool-runs' })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data).toHaveLength(1)
  })
})

describe('GET /api/v1/tool-runs/:id', () => {
  let app: ReturnType<typeof Fastify>

  beforeEach(async () => {
    app = await buildApp()
  })

  afterEach(async () => {
    await app.close()
  })

  it('returns a single tool run by id', async () => {
    const mockRun = { id: 'r1', tool_id: 't1', project_id: 'proj-1', status: 'completed', trace: [] }
    vi.mocked(getDb).mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: mockRun, error: null }),
      })),
    } as never)

    const res = await app.inject({ method: 'GET', url: '/api/v1/tool-runs/r1' })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.id).toBe('r1')
  })

  it('returns 404 when tool run not found', async () => {
    vi.mocked(getDb).mockReturnValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: new Error('not found') }),
      })),
    } as never)

    const res = await app.inject({ method: 'GET', url: '/api/v1/tool-runs/nonexistent' })
    expect(res.statusCode).toBe(404)
  })
})
