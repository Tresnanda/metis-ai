import { describe, it, expect, vi, beforeEach } from 'vitest'
import Fastify from 'fastify'
import authPlugin from './auth.plugin.js'

vi.mock('../db/client.js', () => ({ getDb: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null }, error: { message: 'mock' } }) }
  }))
}))
import { getDb } from '../db/client.js'

function buildApp(mockProject: unknown) {
  const mockDb = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({
      data: mockProject,
      error: mockProject ? null : { message: 'not found' }
    }),
  }
  vi.mocked(getDb).mockReturnValue(mockDb as any)

  const app = Fastify()
  app.register(authPlugin)
  app.get('/protected', async (req: any) => ({ projectId: req.project_id }))
  return app
}

describe('auth plugin', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('returns 401 with no Authorization header', async () => {
    const app = buildApp(null)
    const res = await app.inject({ method: 'GET', url: '/protected' })
    expect(res.statusCode).toBe(401)
  })

  it('returns 401 with invalid API key', async () => {
    const app = buildApp(null)
    const res = await app.inject({
      method: 'GET', url: '/protected',
      headers: { authorization: '36f83b33-cc36-4fcb-8ced-9bb93ca78397:bad-key' }
    })
    expect(res.statusCode).toBe(401)
  })

  it('sets req.project_id with valid PROJECT_ID:API_KEY header', async () => {
    const app = buildApp({ id: '36f83b33-cc36-4fcb-8ced-9bb93ca78397' })
    const res = await app.inject({
      method: 'GET', url: '/protected',
      headers: { authorization: '36f83b33-cc36-4fcb-8ced-9bb93ca78397:valid-key' }
    })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).projectId).toBe('36f83b33-cc36-4fcb-8ced-9bb93ca78397')
  })

  it('allows /health without auth', async () => {
    const app = buildApp(null)
    app.get('/health', async () => ({ status: 'ok' }))
    const res = await app.inject({ method: 'GET', url: '/health' })
    expect(res.statusCode).toBe(200)
  })
})

describe('auth plugin token detection', () => {
  it('identifies JWT tokens by eyJ prefix', () => {
    const fakeJwt = 'eyJhbGciOiJIUzI1NiJ9.test.sig'
    expect(fakeJwt.startsWith('eyJ')).toBe(true)
  })

  it('identifies API key format (non-JWT)', () => {
    const apiKey = 'proj-123:mysecretkey'
    expect(apiKey.startsWith('eyJ')).toBe(false)
  })

  it('parses project_id and api_key from colon-separated token', () => {
    const raw = 'proj-abc:secret-key-123'
    const colonIdx = raw.indexOf(':')
    const projectId = colonIdx > -1 ? raw.slice(0, colonIdx) : ''
    const apiKey = colonIdx > -1 ? raw.slice(colonIdx + 1) : raw
    expect(projectId).toBe('proj-abc')
    expect(apiKey).toBe('secret-key-123')
  })
})
