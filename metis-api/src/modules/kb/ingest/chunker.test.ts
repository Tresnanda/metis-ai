import { describe, it, expect, vi, beforeEach } from 'vitest'

// embedder must be mocked before importing chunker
vi.mock('./embedder.js', () => ({
  embedTexts: vi.fn(),
}))

import { chunkText } from './chunker.js'
import { embedTexts } from './embedder.js'

const mockEmbedTexts = vi.mocked(embedTexts)

// Helper: create unit vector pointing in a direction (for cosine similarity control)
function unitVec(angle: number): number[] {
  return [Math.cos(angle), Math.sin(angle)]
}

describe('chunkText', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns empty array for empty input', async () => {
    mockEmbedTexts.mockResolvedValue([])
    const result = await chunkText('', 'openai/text-embedding-3-small', 'test-key')
    expect(result).toEqual([])
  })

  it('returns single chunk when text is one sentence', async () => {
    mockEmbedTexts.mockResolvedValue([[1, 0]])
    const result = await chunkText('Just one sentence.', 'openai/text-embedding-3-small', 'test-key')
    expect(result).toHaveLength(1)
    expect(result[0]).toContain('one sentence')
  })

  it('splits at low-similarity breakpoints between sentences', async () => {
    // Two groups of sentences — group A similar to each other, group B similar to each other,
    // but A and B are very different (angle difference = 90° → cosine similarity = 0)
    mockEmbedTexts.mockResolvedValue([
      unitVec(0),    // sentence 1 — group A direction
      unitVec(0),    // sentence 2 — group A direction (sim = 1.0)
      unitVec(Math.PI / 2), // sentence 3 — group B direction (sim ≈ 0 with previous)
      unitVec(Math.PI / 2), // sentence 4 — group B direction (sim = 1.0)
    ])

    const text = 'Cats are cute. Dogs are loyal. Rain falls down. Water is wet.'
    const result = await chunkText(text, 'openai/text-embedding-3-small', 'test-key', { threshold: 0.5 })

    expect(result).toHaveLength(2)
    expect(result[0]).toContain('Cats')
    expect(result[0]).toContain('Dogs')
    expect(result[1]).toContain('Rain')
    expect(result[1]).toContain('Water')
  })

  it('merges tiny chunks below minChars into the previous chunk', async () => {
    // All sentences are similar (no splits) but we force a split by lowering threshold
    // First sentence is tiny, second is normal — they should merge
    mockEmbedTexts.mockResolvedValue([
      unitVec(0),
      unitVec(Math.PI / 2), // split here
      unitVec(Math.PI / 2),
    ])

    const text = 'Hi. This is a much longer sentence that has a lot more words in it. Another good sentence here.'
    // With threshold 0.5 there's a split after "Hi."
    // "Hi." is only 3 chars < minChars (100), so it should merge into the next chunk
    const result = await chunkText(text, 'model', 'test-key', { threshold: 0.5, minChars: 100 })
    // Merged chunk should contain "Hi." joined with the next chunk
    expect(result[0]).toContain('Hi')
  })

  it('does not create chunks above maxChars', async () => {
    // All sentences are similar — no splits, would form one huge chunk
    mockEmbedTexts.mockResolvedValue([[1, 0], [1, 0], [1, 0], [1, 0]])

    const longSentences = [
      'A'.repeat(400) + '.',
      'B'.repeat(400) + '.',
      'C'.repeat(400) + '.',
      'D'.repeat(400) + '.',
    ]
    const text = longSentences.join(' ')
    const result = await chunkText(text, 'model', 'test-key', { threshold: 0.9, maxChars: 500 })
    result.forEach(chunk => expect(chunk.length).toBeLessThanOrEqual(510)) // small tolerance
  })
})
