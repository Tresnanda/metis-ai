import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../kb/search.service.js', () => ({
  searchKb: vi.fn().mockResolvedValue([
    { id: 'c1', content: 'relevant chunk', chunk_index: 0, metadata: {}, parent_text: 'doc', similarity: 0.9 },
  ]),
}))

import { runKbStep } from './kb.step.js'
import { searchKb } from '../../kb/search.service.js'

describe('runKbStep', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('calls searchKb with kb_id, query, and top_k', async () => {
    const result = await runKbStep({ kb_id: 'kb-1', query: 'what is X?', top_k: 3 })

    expect(searchKb).toHaveBeenCalledWith('kb-1', 'what is X?', 3)
    expect(result.chunks).toHaveLength(1)
    expect(result.chunks[0].content).toBe('relevant chunk')
  })

  it('uses default top_k of 5 when not specified', async () => {
    await runKbStep({ kb_id: 'kb-1', query: 'test' })
    expect(searchKb).toHaveBeenCalledWith('kb-1', 'test', 5)
  })
})
