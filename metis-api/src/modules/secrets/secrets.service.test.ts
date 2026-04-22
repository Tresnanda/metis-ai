import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../db/client.js', () => ({ getDb: vi.fn() }))
import { getDb } from '../../db/client.js'
import { SecretsService } from './secrets.service.js'

describe('SecretsService', () => {
  let service: SecretsService

  beforeEach(() => { service = new SecretsService() })

  it('returns empty object when project has no secrets', async () => {
    const mockDb = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({ data: [], error: null }),
    }
    vi.mocked(getDb).mockReturnValue(mockDb as any)
    const secrets = await service.getSecrets('project-1')
    expect(secrets).toEqual({})
  })

  it('returns secrets keyed by name', async () => {
    const mockDb = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({
        data: [
          { name: 'STRIPE_KEY', value_encrypted: 'sk_test_123' },
          { name: 'WEBHOOK_SECRET', value_encrypted: 'whsec_abc' },
        ],
        error: null
      }),
    }
    vi.mocked(getDb).mockReturnValue(mockDb as any)
    const secrets = await service.getSecrets('project-1')
    expect(secrets).toEqual({ STRIPE_KEY: 'sk_test_123', WEBHOOK_SECRET: 'whsec_abc' })
  })

  it('injects secrets into template string', () => {
    const result = service.injectSecrets(
      'Authorization: Bearer {{secrets.MY_KEY}}',
      { MY_KEY: 'abc123' }
    )
    expect(result).toBe('Authorization: Bearer abc123')
  })

  it('leaves unknown secret references unchanged', () => {
    const result = service.injectSecrets('{{secrets.MISSING}}', {})
    expect(result).toBe('{{secrets.MISSING}}')
  })
})
