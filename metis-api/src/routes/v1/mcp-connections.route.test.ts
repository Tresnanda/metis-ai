import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockDb = {
  from: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  insert: vi.fn().mockReturnThis(),
  delete: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  single: vi.fn(),
}
vi.mock('../../db/client.js', () => ({ getDb: () => mockDb }))

import { createMcpConnectionKey, hashKey } from './mcp-connections.route.js'

describe('mcp-connections helpers', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('createMcpConnectionKey returns a metis_mcp_ prefixed key', () => {
    const key = createMcpConnectionKey()
    expect(key).toMatch(/^metis_mcp_[a-zA-Z0-9_-]{32}$/)
  })

  it('hashKey returns a 64-char hex string', () => {
    const hash = hashKey('metis_mcp_test')
    expect(hash).toMatch(/^[a-f0-9]{64}$/)
    expect(hashKey('metis_mcp_test')).toBe(hash) // deterministic
  })

  it('different keys produce different hashes', () => {
    expect(hashKey('metis_mcp_aaa')).not.toBe(hashKey('metis_mcp_bbb'))
  })
})
