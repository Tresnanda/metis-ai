import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('./ingest/embedder.js', () => ({
  embedTexts: vi.fn().mockResolvedValue([[0.1, 0.2, 0.3]]),
}))

vi.mock('../../db/client.js', () => ({ getDb: vi.fn() }))

import { embedTexts } from './ingest/embedder.js'
import { getDb } from '../../db/client.js'
import { searchKb } from './search.service.js'

const mockChunks = [
  { id: 'c1', content: 'relevant chunk', chunk_index: 0, metadata: {}, parent_text: 'full doc text', similarity: 0.95 },
  { id: 'c2', content: 'less relevant', chunk_index: 1, metadata: {}, parent_text: 'other doc', similarity: 0.72 },
]

function makeMockDb(rpcResult = { data: mockChunks, error: null }) {
  const mockDb = {
    from: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({
      data: { embedding_model: 'openai/text-embedding-3-small' },
      error: null,
    }),
    rpc: vi.fn().mockResolvedValue(rpcResult),
  }
  vi.mocked(getDb).mockReturnValue(mockDb as any)
  return mockDb
}

describe('searchKb', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('embeds query and calls search_kb_chunks RPC with correct params', async () => {
    const mockDb = makeMockDb()

    const results = await searchKb('kb-1', 'what is the policy?', 5)

    expect(embedTexts).toHaveBeenCalledWith(['what is the policy?'], 'openai/text-embedding-3-small', '')
    expect(mockDb.rpc).toHaveBeenCalledWith('search_kb_chunks', {
      p_kb_id: 'kb-1',
      p_embedding: [0.1, 0.2, 0.3],
      p_top_k: 5,
    })
    expect(results).toEqual(mockChunks)
  })

  it('returns empty array when no chunks match', async () => {
    makeMockDb({ data: [], error: null })
    const results = await searchKb('kb-1', 'nothing', 5)
    expect(results).toEqual([])
  })

  it('throws when RPC call fails', async () => {
    makeMockDb({ data: null, error: { message: 'pgvector error' } } as any)
    await expect(searchKb('kb-1', 'query', 5)).rejects.toThrow('pgvector error')
  })
})
