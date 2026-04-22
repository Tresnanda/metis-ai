import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('./extractor.js', () => ({
  extractText: vi.fn().mockResolvedValue('extracted raw text'),
}))

vi.mock('./chunker.js', () => ({
  chunkText: vi.fn().mockResolvedValue(['chunk one', 'chunk two']),
}))

vi.mock('./embedder.js', () => ({
  embedTexts: vi.fn().mockResolvedValue([[0.1, 0.2], [0.3, 0.4]]),
}))

vi.mock('../../../db/client.js', () => ({ getDb: vi.fn() }))

import { extractText } from './extractor.js'
import { chunkText } from './chunker.js'
import { embedTexts } from './embedder.js'
import { getDb } from '../../../db/client.js'
import { ingestDocument } from './ingest.service.js'

function makeMockDb() {
  const docInsert = {
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: { id: 'doc-1' }, error: null }),
  }
  const chunkInsert = {
    insert: vi.fn().mockResolvedValue({ error: null }),
  }
  const mockDb = {
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'kb_documents') return docInsert
      if (table === 'kb_chunks') return chunkInsert
      return docInsert
    }),
  }
  vi.mocked(getDb).mockReturnValue(mockDb as any)
  return { mockDb, docInsert, chunkInsert }
}

describe('ingestDocument', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('runs full pipeline: extract → chunk → embed → insert doc + chunks', async () => {
    const { chunkInsert } = makeMockDb()

    const result = await ingestDocument(
      'kb-1',
      { type: 'text', content: 'raw text' },
      'Test Doc',
      { author: 'Alice' },
      'openai/text-embedding-3-small',
      'test-api-key'
    )

    expect(extractText).toHaveBeenCalledWith({ type: 'text', content: 'raw text' })
    expect(chunkText).toHaveBeenCalledWith('extracted raw text', 'openai/text-embedding-3-small', 'test-api-key')
    expect(embedTexts).toHaveBeenCalledWith(['chunk one', 'chunk two'], 'openai/text-embedding-3-small', 'test-api-key')
    expect(chunkInsert.insert).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ content: 'chunk one', chunk_index: 0, kb_id: 'kb-1' }),
        expect.objectContaining({ content: 'chunk two', chunk_index: 1, kb_id: 'kb-1' }),
      ])
    )
    expect(result).toEqual({ documentId: 'doc-1', chunkCount: 2 })
  })

  it('returns chunkCount matching number of chunks produced', async () => {
    vi.mocked(chunkText).mockResolvedValueOnce(['a', 'b', 'c'])
    vi.mocked(embedTexts).mockResolvedValueOnce([[1], [2], [3]])
    makeMockDb()

    const result = await ingestDocument('kb-1', { type: 'text', content: 'x' }, null, {}, 'model', 'test-key')
    expect(result.chunkCount).toBe(3)
  })

  it('throws when document insert fails', async () => {
    const { mockDb } = makeMockDb()
    ;(mockDb.from as ReturnType<typeof vi.fn>).mockImplementation(() => ({
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: { message: 'constraint violation' } }),
    }))

    await expect(
      ingestDocument('kb-1', { type: 'text', content: 'x' }, null, {}, 'model', 'test-key')
    ).rejects.toThrow('constraint violation')
  })
})
