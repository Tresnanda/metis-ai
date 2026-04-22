import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify from 'fastify'
import fp from 'fastify-plugin'

vi.mock('../../db/client.js', () => ({ getDb: vi.fn() }))

import { registerRunRoutes } from './runs.route.js'
import { getDb } from '../../db/client.js'

const PROJECT_ID = 'proj-1'

async function buildApp() {
  const app = Fastify()
  // inject project_id decorator used by real auth plugin
  app.addHook('onRequest', async (req) => {
    ;(req as unknown as { project_id: string }).project_id = PROJECT_ID
  })
  await app.register(fp(registerRunRoutes))
  return app
}

/**
 * Build a Supabase-like chain where every builder method returns the chain,
 * and the chain is thenable (resolves with queued results in order).
 *
 * Usage: pass results in the order they'll be awaited (either by .single()
 * or by awaiting the chain directly, e.g. after .limit()).
 */
function makeChainDb(responses: Array<{ data: unknown; error: unknown }>) {
  let i = 0
  const chain: Record<string, unknown> = {}
  const builderMethods = ['from', 'select', 'eq', 'in', 'order', 'limit', 'gte', 'lte'] as const
  for (const m of builderMethods) chain[m] = vi.fn().mockReturnValue(chain)
  chain.single = vi.fn().mockImplementation(() => Promise.resolve(responses[i++]))
  chain.then = (resolve: (v: unknown) => void) => resolve(responses[i++])
  return chain
}

describe('runs.route', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('GET /api/v1/runs/:id returns 404 when run not found', async () => {
    const mockDb = makeChainDb([{ data: null, error: null }])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/runs/nonexistent-id' })
    expect(res.statusCode).toBe(404)
    expect(res.json()).toMatchObject({ error: 'Run not found' })
  })

  it('GET /api/v1/runs/:id returns 404 when run belongs to different project', async () => {
    // run lookup returns row, then agent-in-project check returns null
    const mockDb = makeChainDb([
      { data: { id: 'run-x', agent_id: 'other-agent', status: 'completed', input_tokens: 0, output_tokens: 0, cached_input_tokens: 0, cost_usd: null, pricing_model_version: null }, error: null },
      { data: null, error: null },
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/runs/run-x' })
    expect(res.statusCode).toBe(404)
  })

  it('GET /api/v1/runs/:id returns usage object with coerced numbers', async () => {
    const runRow = {
      id: 'run-1',
      agent_id: 'agent-1',
      status: 'completed',
      started_at: '2026-04-20T00:00:00Z',
      completed_at: '2026-04-20T00:01:00Z',
      output: null,
      trace: null,
      input_tokens: 100,
      output_tokens: 20,
      cached_input_tokens: 30,
      cost_usd: '0.00051',
      pricing_model_version: '2026-04-20',
    }
    const mockDb = makeChainDb([
      { data: runRow, error: null },
      { data: { id: 'agent-1' }, error: null },
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/runs/run-1' })
    expect(res.statusCode).toBe(200)

    const body = res.json()
    const run = body.data

    expect(run.usage).toEqual({
      input_tokens: 100,
      output_tokens: 20,
      cached_input_tokens: 30,
      cost_usd: 0.00051,
      pricing_model_version: '2026-04-20',
    })
    expect(run).not.toHaveProperty('input_tokens')
    expect(run).not.toHaveProperty('output_tokens')
    expect(run).not.toHaveProperty('cached_input_tokens')
    expect(run).not.toHaveProperty('cost_usd')
    expect(run).not.toHaveProperty('pricing_model_version')
  })

  it('GET /api/v1/runs/:id returns usage with all-null fields for runs without usage', async () => {
    const runRow = {
      id: 'run-2',
      agent_id: 'agent-1',
      status: 'completed',
      started_at: '2026-04-20T00:00:00Z',
      completed_at: '2026-04-20T00:01:00Z',
      output: null,
      trace: null,
      input_tokens: null,
      output_tokens: null,
      cached_input_tokens: null,
      cost_usd: null,
      pricing_model_version: null,
    }
    const mockDb = makeChainDb([
      { data: runRow, error: null },
      { data: { id: 'agent-1' }, error: null },
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/runs/run-2' })
    expect(res.statusCode).toBe(200)

    const body = res.json()
    expect(body.data.usage).toEqual({
      input_tokens: null,
      output_tokens: null,
      cached_input_tokens: null,
      cost_usd: null,
      pricing_model_version: null,
    })
  })

  it('GET /api/v1/runs returns empty list when project has no agents', async () => {
    const mockDb = makeChainDb([
      { data: [], error: null }, // agents lookup → empty
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/runs' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ data: [] })
  })

  it('GET /api/v1/runs?agent_id=foo returns empty when agent not in project', async () => {
    const mockDb = makeChainDb([
      { data: [{ id: 'agent-1' }, { id: 'agent-2' }], error: null },
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/runs?agent_id=cross-project-agent' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ data: [] })
  })

  it('GET /api/v1/runs maps each row through the shape helper and scopes by project agents', async () => {
    const rows = [
      {
        id: 'run-a',
        agent_id: 'agent-1',
        status: 'completed',
        started_at: '2026-04-20T00:00:00Z',
        completed_at: '2026-04-20T00:01:00Z',
        output: null,
        trace: null,
        input_tokens: 50,
        output_tokens: 10,
        cached_input_tokens: 5,
        cost_usd: '0.00025',
        pricing_model_version: '2026-04-20',
      },
      {
        id: 'run-b',
        agent_id: 'agent-2',
        status: 'failed',
        started_at: '2026-04-20T01:00:00Z',
        completed_at: null,
        output: null,
        trace: null,
        input_tokens: null,
        output_tokens: null,
        cached_input_tokens: null,
        cost_usd: null,
        pricing_model_version: null,
      },
    ]
    const mockDb = makeChainDb([
      { data: [{ id: 'agent-1' }, { id: 'agent-2' }], error: null }, // agents
      { data: rows, error: null }, // runs
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/runs' })
    expect(res.statusCode).toBe(200)

    const body = res.json()
    expect(body.data).toHaveLength(2)

    for (const run of body.data) {
      expect(run).toHaveProperty('usage')
      expect(typeof run.usage).toBe('object')
      expect(run).not.toHaveProperty('cost_usd')
    }

    expect(body.data[0].usage.cost_usd).toBe(0.00025)
    expect(body.data[1].usage).toEqual({
      input_tokens: null,
      output_tokens: null,
      cached_input_tokens: null,
      cost_usd: null,
      pricing_model_version: null,
    })

    expect(mockDb.in).toHaveBeenCalledWith('agent_id', ['agent-1', 'agent-2'])
  })
})

describe('GET /api/v1/agents/:id/usage', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('returns 404 when agent is not in the caller project', async () => {
    const mockDb = makeChainDb([
      { data: null, error: null }, // ownership check fails
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/agents/other-agent/usage' })
    expect(res.statusCode).toBe(404)
  })

  it('returns zero totals and empty by_day when no runs match', async () => {
    const mockDb = makeChainDb([
      { data: { id: 'agent-1' }, error: null }, // ownership ok
      { data: [], error: null }, // usage rows
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/agents/agent-1/usage' })
    expect(res.statusCode).toBe(200)

    const body = res.json()
    expect(body.data).toMatchObject({
      total_runs: 0,
      total_input_tokens: 0,
      total_output_tokens: 0,
      total_cached_input_tokens: 0,
      total_cost_usd: 0,
      by_day: [],
      truncated: false,
    })
  })

  it('sums tokens and cost across multiple runs and buckets by day sorted ascending', async () => {
    const rows = [
      { input_tokens: 100, output_tokens: 20, cached_input_tokens: 30, cost_usd: '0.00051', completed_at: '2026-04-18T10:00:00Z' },
      { input_tokens: 100, output_tokens: 20, cached_input_tokens: 30, cost_usd: '0.00051', completed_at: '2026-04-19T10:00:00Z' },
      { input_tokens: 100, output_tokens: 20, cached_input_tokens: 30, cost_usd: '0.00051', completed_at: '2026-04-19T11:00:00Z' },
    ]
    const mockDb = makeChainDb([
      { data: { id: 'agent-1' }, error: null },
      { data: rows, error: null },
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/agents/agent-1/usage' })
    expect(res.statusCode).toBe(200)

    const body = res.json()
    const data = body.data
    expect(data.total_runs).toBe(3)
    expect(data.total_input_tokens).toBe(300)
    expect(data.total_output_tokens).toBe(60)
    expect(data.total_cached_input_tokens).toBe(90)
    expect(data.total_cost_usd).toBeCloseTo(0.00153, 6)
    expect(data.by_day).toHaveLength(2)
    expect(data.by_day[0].day).toBe('2026-04-18')
    expect(data.by_day[1].day).toBe('2026-04-19')
    expect(data.by_day[1].input).toBe(200)
    expect(data.truncated).toBe(false)
  })

  it('sets total_cost_usd to null when any run has null cost_usd, per-day follows same rule', async () => {
    const rows = [
      { input_tokens: 100, output_tokens: 20, cached_input_tokens: 30, cost_usd: '0.00051', completed_at: '2026-04-18T10:00:00Z' },
      { input_tokens: 100, output_tokens: 20, cached_input_tokens: 30, cost_usd: null, completed_at: '2026-04-19T10:00:00Z' },
    ]
    const mockDb = makeChainDb([
      { data: { id: 'agent-1' }, error: null },
      { data: rows, error: null },
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/v1/agents/agent-1/usage' })
    expect(res.statusCode).toBe(200)

    const body = res.json()
    const data = body.data
    expect(data.total_cost_usd).toBeNull()
    const day19 = data.by_day.find((d: { day: string }) => d.day === '2026-04-19')
    expect(day19.cost_usd).toBeNull()
    const day18 = data.by_day.find((d: { day: string }) => d.day === '2026-04-18')
    expect(day18.cost_usd).toBeCloseTo(0.00051, 6)
  })

  it('forwards from and to query params to gte and lte filter calls', async () => {
    const mockDb = makeChainDb([
      { data: { id: 'agent-1' }, error: null },
      { data: [], error: null },
    ])
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/agents/agent-1/usage?from=2026-04-01&to=2026-04-30',
    })
    expect(res.statusCode).toBe(200)

    expect(mockDb.gte).toHaveBeenCalledWith('completed_at', '2026-04-01')
    expect(mockDb.lte).toHaveBeenCalledWith('completed_at', '2026-04-30')
  })
})
