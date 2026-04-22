import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify from 'fastify'
import fp from 'fastify-plugin'

vi.mock('../../db/client.js', () => ({
  getDb: vi.fn(),
}))

import { registerConversationRoutes } from './conversations.route.js'
import { getDb } from '../../db/client.js'

function makeMockDb(overrides: Record<string, unknown> = {}) {
  const base = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    delete: vi.fn().mockReturnThis(),
  }
  return { ...base, ...overrides }
}

async function buildApp(projectId = 'proj-1') {
  const app = Fastify()
  app.decorateRequest('project_id', projectId)
  app.addHook('onRequest', async (req) => { req.project_id = projectId })
  await app.register(fp(registerConversationRoutes))
  return app
}

describe('DELETE /api/v1/conversations', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('returns 400 when conversation_id query param is missing', async () => {
    const mockDb = makeMockDb()
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)
    const app = await buildApp()
    const res = await app.inject({ method: 'DELETE', url: '/api/v1/conversations' })
    expect(res.statusCode).toBe(400)
  })

  it('returns 404 when conversation does not belong to project', async () => {
    const mockDb = makeMockDb()
    // Ownership check returns null
    mockDb.single.mockResolvedValueOnce({ data: null, error: null })
    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)
    const app = await buildApp()
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/v1/conversations?conversation_id=conv-1',
    })
    expect(res.statusCode).toBe(404)
  })

  it('deletes memory KB and conversation row, returns 204', async () => {
    const mockDb = makeMockDb()
    // Ownership check returns the conversation
    mockDb.single
      .mockResolvedValueOnce({ data: { id: 'uuid-1', conversation_id: 'conv-1' }, error: null })
    // KB lookup by name returns a KB
    mockDb.single
      .mockResolvedValueOnce({ data: { id: 'kb-uuid-1' }, error: null })

    // Set up delete chain: each .delete().eq().eq() resolves to { error: null }
    const makeDeleteChain = () => ({
      eq: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ error: null })
      })
    })
    mockDb.delete
      .mockReturnValueOnce(makeDeleteChain())  // KB delete
      .mockReturnValueOnce(makeDeleteChain())  // conversation delete

    vi.mocked(getDb).mockReturnValue(mockDb as ReturnType<typeof getDb>)
    const app = await buildApp()
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/v1/conversations?conversation_id=conv-1',
    })
    expect(res.statusCode).toBe(204)
    expect(mockDb.delete).toHaveBeenCalledTimes(2) // once for KB, once for conversation
  })
})
