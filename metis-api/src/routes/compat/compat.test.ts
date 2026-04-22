import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify from 'fastify'

vi.mock('../../db/client.js', () => ({ getDb: vi.fn() }))
vi.mock('../../queue/agent-run.queue.js', () => ({
  agentRunQueue: { add: vi.fn().mockResolvedValue({ id: 'job-123' }), getJob: vi.fn() }
}))
import { getDb } from '../../db/client.js'
import { agentRunQueue } from '../../queue/agent-run.queue.js'
import { registerCompatRoutes } from './index.js'

function buildApp(agentExists: boolean) {
  const mockDb = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    single: vi.fn()
      .mockResolvedValueOnce({ data: agentExists ? { id: 'agent-1' } : null, error: agentExists ? null : { message: 'not found' } })
      .mockResolvedValue({ data: { id: 'run-1' }, error: null })
  }
  vi.mocked(getDb).mockReturnValue(mockDb as any)

  const app = Fastify()
  app.decorateRequest('project_id', '')
  app.addHook('onRequest', async (req: any) => {
    req.project_id = '36f83b33-cc36-4fcb-8ced-9bb93ca78397'
  })
  app.register(registerCompatRoutes)
  return app
}

describe('POST /latest/agents/trigger', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('returns job_info with job_id and studio_id', async () => {
    const app = buildApp(true)
    const res = await app.inject({
      method: 'POST',
      url: '/latest/agents/trigger',
      payload: {
        agent_id: 'agent-1',
        message: { role: 'user', content: 'hey' },
        params: { creator_name: 'Alice' },
        conversation_id: 'creator-1_fan-1'
      }
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.job_info.job_id).toBe('job-123')
    expect(body.job_info.studio_id).toBe('agent-1')
    expect(body.conversation_id).toBe('creator-1_fan-1')
  })

  it('returns 404 when agent not found', async () => {
    const app = buildApp(false)
    const res = await app.inject({
      method: 'POST',
      url: '/latest/agents/trigger',
      payload: { agent_id: 'missing', message: { role: 'user', content: 'hi' } }
    })
    expect(res.statusCode).toBe(404)
  })
})

describe('GET /latest/studios/:studioId/async_poll/:jobId', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('returns chain-success when job completed', async () => {
    vi.mocked(agentRunQueue.getJob).mockResolvedValue({
      data: { projectId: '36f83b33-cc36-4fcb-8ced-9bb93ca78397' },
      getState: async () => 'completed',
      returnvalue: { type: 1, message: 'hey', amount: null, bundle_slug: null }
    } as any)
    const app = buildApp(true)
    const res = await app.inject({
      method: 'GET',
      url: '/latest/studios/agent-1/async_poll/job-123'
    })
    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.updates[0].type).toBe('chain-success')
    const answer = JSON.parse(body.updates[0].output.output.answer)
    expect(answer.type).toBe(1)
    expect(answer.message).toBe('hey')
  })

  it('returns empty updates when job still running', async () => {
    vi.mocked(agentRunQueue.getJob).mockResolvedValue({
      data: { projectId: '36f83b33-cc36-4fcb-8ced-9bb93ca78397' },
      getState: async () => 'active'
    } as any)
    const app = buildApp(true)
    const res = await app.inject({
      method: 'GET',
      url: '/latest/studios/agent-1/async_poll/job-123'
    })
    expect(JSON.parse(res.body).updates).toEqual([])
  })

  it('returns chain-error when job failed', async () => {
    vi.mocked(agentRunQueue.getJob).mockResolvedValue({
      data: { projectId: '36f83b33-cc36-4fcb-8ced-9bb93ca78397' },
      getState: async () => 'failed',
      failedReason: 'Agent not found'
    } as any)
    const app = buildApp(true)
    const res = await app.inject({
      method: 'GET',
      url: '/latest/studios/agent-1/async_poll/job-123'
    })
    const body = JSON.parse(res.body)
    expect(body.updates[0].type).toBe('chain-error')
  })
})
