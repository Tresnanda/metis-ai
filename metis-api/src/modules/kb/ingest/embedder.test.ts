import { describe, it, expect, vi, beforeEach } from 'vitest'

import { embedTexts } from './embedder.js'

describe('embedTexts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls OpenRouter embeddings endpoint with correct shape', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [
          { embedding: [0.1, 0.2, 0.3] },
          { embedding: [0.4, 0.5, 0.6] },
        ],
      }),
    })

    const result = await embedTexts(['hello', 'world'], 'openai/text-embedding-3-small', 'test-or-key')

    expect(global.fetch).toHaveBeenCalledWith(
      'https://openrouter.ai/api/v1/embeddings',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-or-key',
        }),
        body: JSON.stringify({ model: 'openai/text-embedding-3-small', input: ['hello', 'world'] }),
      })
    )
    expect(result).toEqual([[0.1, 0.2, 0.3], [0.4, 0.5, 0.6]])
  })

  it('throws on non-ok response', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      text: async () => 'rate limited',
    })

    await expect(embedTexts(['hello'], 'openai/text-embedding-3-small', 'test-or-key')).rejects.toThrow('429')
  })

  it('returns one vector per input text', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{ embedding: [1, 2] }, { embedding: [3, 4] }, { embedding: [5, 6] }],
      }),
    })

    const result = await embedTexts(['a', 'b', 'c'], 'openai/text-embedding-3-small', 'test-or-key')
    expect(result).toHaveLength(3)
  })
})
