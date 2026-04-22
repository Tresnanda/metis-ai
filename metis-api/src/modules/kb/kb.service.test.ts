import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../db/client.js', () => ({ getDb: vi.fn() }))

import { getDb } from '../../db/client.js'
import { KbService } from './kb.service.js'

function makeMockDb(overrides: Partial<Record<string, unknown>> = {}) {
  const base = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    limit: vi.fn().mockResolvedValue({ data: [], error: null }),
    ...overrides,
  }
  vi.mocked(getDb).mockReturnValue(base as any)
  return base
}

describe('KbService', () => {
  let service: KbService

  beforeEach(() => {
    service = new KbService()
    vi.clearAllMocks()
  })

  describe('createKb', () => {
    it('inserts KB with project_id and returns the created row', async () => {
      const mockDb = makeMockDb()
      mockDb.single.mockResolvedValueOnce({
        data: { id: 'kb-1', name: 'My KB', project_id: 'proj-1' },
        error: null,
      })
      const result = await service.createKb('proj-1', { name: 'My KB', description: null, embedding_model: 'openai/text-embedding-3-small' })
      expect(mockDb.insert).toHaveBeenCalledWith(
        expect.objectContaining({ project_id: 'proj-1', name: 'My KB' })
      )
      expect(result.id).toBe('kb-1')
    })
  })

  describe('listKbs', () => {
    it('queries by project_id', async () => {
      const mockDb = makeMockDb()
      mockDb.order.mockResolvedValueOnce({ data: [], error: null })
      await service.listKbs('proj-1')
      expect(mockDb.eq).toHaveBeenCalledWith('project_id', 'proj-1')
    })
  })

  describe('getKb', () => {
    it('returns null when not found', async () => {
      const mockDb = makeMockDb()
      mockDb.single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } })
      const result = await service.getKb('kb-1', 'proj-1')
      expect(result).toBeNull()
    })
  })

  describe('deleteKb', () => {
    it('deletes by id and project_id', async () => {
      const mockDb = makeMockDb()
      mockDb.eq.mockReturnThis()
      ;(mockDb as any).then = undefined
      const deleteChain = { error: null }
      mockDb.delete.mockReturnValue({
        eq: vi.fn().mockReturnValue({ eq: vi.fn().mockResolvedValue(deleteChain) })
      })
      await service.deleteKb('kb-1', 'proj-1')
      expect(mockDb.delete).toHaveBeenCalled()
    })
  })

  describe('getOrCreateMemoryKb', () => {
    it('returns existing KB id if found', async () => {
      const mockDb = makeMockDb()
      mockDb.single.mockResolvedValueOnce({ data: { id: 'memory-kb-1' }, error: null })
      const id = await service.getOrCreateMemoryKb('agent-1', 'conv-1', 'proj-1')
      expect(id).toBe('memory-kb-1')
    })

    it('creates new KB with conversation-scoped name', async () => {
      const mockDb = makeMockDb()
      mockDb.single
        .mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } })
        .mockResolvedValueOnce({ data: { id: 'new-memory-kb' }, error: null })
      const id = await service.getOrCreateMemoryKb('agent-1', 'conv-1', 'proj-1')
      expect(id).toBe('new-memory-kb')
      expect(mockDb.insert).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'conv:conv-1:memory' })
      )
    })
  })
})
