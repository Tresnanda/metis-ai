import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify from 'fastify'
import fp from 'fastify-plugin'

// Mock getDb
vi.mock('../../db/client.js', () => ({
  getDb: vi.fn(() => ({
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { id: 'agent-1' }, error: null }),
  })),
}))

// Mock queue
vi.mock('../../queue/agent-run.queue.js', () => ({
  agentRunQueue: { add: vi.fn().mockResolvedValue({ id: 'job-1' }) },
}))

import { registerTriggerRouteV1 } from './trigger.route.js'

async function buildApp(projectId = 'proj-1') {
  const app = Fastify()
  app.decorateRequest('project_id', projectId)
  app.addHook('onRequest', async (req) => { req.project_id = projectId })
  await app.register(fp(registerTriggerRouteV1))
  return app
}

describe('POST /api/v1/agents/:id/trigger', () => {
  it('returns run_id and conversation_id on success', async () => {
    const { getDb } = await import('../../db/client.js')
    const mockDb = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn()
        .mockResolvedValueOnce({ data: { id: 'agent-1' }, error: null })   // agent lookup
        .mockResolvedValueOnce({ data: { id: 'run-1' }, error: null }),    // run insert
    }
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/agents/agent-1/trigger',
      payload: { message: { role: 'user', content: 'hello' } },
    })

    expect(res.statusCode).toBe(200)
    const body = res.json() as { data: { run_id: string; conversation_id: string } }
    expect(body.data.run_id).toBe('run-1')
    expect(typeof body.data.conversation_id).toBe('string')
  })

  it('returns 404 when agent not found', async () => {
    const { getDb } = await import('../../db/client.js')
    const mockDb = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: 'not found' } }),
    }
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)

    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/agents/bad-id/trigger',
      payload: { message: { role: 'user', content: 'hello' } },
    })

    expect(res.statusCode).toBe(404)
  })
})
