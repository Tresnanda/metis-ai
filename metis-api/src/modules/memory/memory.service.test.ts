import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../db/client.js', () => ({ getDb: vi.fn() }))

import { getDb } from '../../db/client.js'
import { MemoryService } from './memory.service.js'
import type { Message } from '../../types.js'

function makeMockDb(overrides: Record<string, unknown> = {}) {
  const defaultResult = { data: [], error: null }
  const base: Record<string, any> = {
    from: vi.fn().mockReturnThis(),
    insert: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    gt: vi.fn().mockReturnThis(),
    single: vi.fn().mockResolvedValue({ data: null, error: null }),
    upsert: vi.fn().mockResolvedValue({ error: null }),
    // Make the builder thenable so awaiting the chain resolves with defaultResult
    then: vi.fn((resolve: (v: unknown) => void) => resolve(defaultResult)),
    ...overrides,
  }
  vi.mocked(getDb).mockReturnValue(base as any)
  return base
}

function makeMessage(id: string, role: Message['role'], content: string): Message {
  return { id, conversation_id: 'c1', role, content, metadata: {}, created_at: '' }
}

describe('MemoryService', () => {
  let service: MemoryService

  beforeEach(() => {
    service = new MemoryService()
    vi.clearAllMocks()
  })

  // ── assembleMessages ──────────────────────────────────────────────────────

  describe('assembleMessages', () => {
    it('builds [system, ...history, user] with no summary or kb hits', () => {
      const history = [
        makeMessage('1', 'user', 'hey'),
        makeMessage('2', 'assistant', 'hi!'),
      ]
      const result = service.assembleMessages('You are X.', history, null, [], 'how are you?')
      expect(result).toEqual([
        { role: 'system', content: 'You are X.' },
        { role: 'user', content: 'hey' },
        { role: 'assistant', content: 'hi!' },
        { role: 'user', content: 'how are you?' },
      ])
    })

    it('injects summary as a system message before recent turns', () => {
      const result = service.assembleMessages('Prompt.', [], 'Past summary here.', [], 'new msg')
      expect(result[1].role).toBe('system')
      expect(result[1].content).toContain('Past summary here.')
      expect(result[1].content).toContain('Conversation summary:')
    })

    it('injects KB hits as system message before summary', () => {
      const kbHits = [
        { id: 'c1', content: 'kb chunk content', chunk_index: 0, metadata: {}, parent_text: 'doc', similarity: 0.9 },
      ]
      const result = service.assembleMessages('Prompt.', [], null, kbHits, 'msg')
      expect(result[1].role).toBe('system')
      expect(result[1].content).toContain('kb chunk content')
    })

    it('works with no history', () => {
      const result = service.assembleMessages('System.', [], null, [], 'first')
      expect(result).toEqual([
        { role: 'system', content: 'System.' },
        { role: 'user', content: 'first' },
      ])
    })
  })

  // ── compactIfNeeded ───────────────────────────────────────────────────────

  describe('compactIfNeeded', () => {
    it('does nothing when epoch message count < compaction_threshold', async () => {
      const fewMessages = Array.from({ length: 10 }, (_, i) =>
        makeMessage(`m${i}`, i % 2 === 0 ? 'user' : 'assistant', `message ${i}`)
      )

      const mockDb = makeMockDb()
      // 1) compactIfNeeded: latest summary → null
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 2) getEpochMessages: latest summary → null (no prior compaction)
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 3) getEpochMessages: all messages → 10 messages (below threshold of 50)
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: fewMessages, error: null })
      )

      const fetchSpy = vi.fn()
      global.fetch = fetchSpy

      const config = { recent_window: 20, compaction_threshold: 50, summary_model: 'anthropic/claude-haiku-4-5', kb_retrieval_enabled: false }
      await service.compactIfNeeded('conv-1', config, 'agent-1', 'proj-1', 'test-key')

      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('calls LLM and inserts summary when epoch count >= compaction_threshold', async () => {
      const epochMessages = Array.from({ length: 50 }, (_, i) =>
        makeMessage(`m${i}`, i % 2 === 0 ? 'user' : 'assistant', `message ${i}`)
      )

      const mockDb = makeMockDb()
      // 1) compactIfNeeded: latest summary → null
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 2) getEpochMessages: latest summary → null
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 3) getEpochMessages: all messages query
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: epochMessages, error: null })
      )

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Compact summary.' } }] }),
      })

      const config = { recent_window: 20, compaction_threshold: 50, summary_model: 'anthropic/claude-haiku-4-5', kb_retrieval_enabled: false }
      await service.compactIfNeeded('conv-1', config, 'agent-1', 'proj-1', 'test-key')

      expect(global.fetch).toHaveBeenCalledWith(
        'https://openrouter.ai/api/v1/chat/completions',
        expect.objectContaining({ method: 'POST' })
      )
      expect(mockDb.insert).toHaveBeenCalledWith(
        expect.objectContaining({ summary: 'Compact summary.' })
      )
    })

    it('folds epoch messages into prior summary when one exists', async () => {
      const epochMessages = Array.from({ length: 50 }, (_, i) =>
        makeMessage(`m${i}`, i % 2 === 0 ? 'user' : 'assistant', `message ${i}`)
      )
      const existingSummary = { summary: 'Prior summary text.', covers_up_to_message_id: 'prev' }

      const mockDb = makeMockDb()
      // 1) compactIfNeeded: latest summary → existing
      mockDb.single.mockResolvedValueOnce({ data: existingSummary, error: null })
      // 2) getEpochMessages: latest summary query
      mockDb.single.mockResolvedValueOnce({ data: existingSummary, error: null })
      // 3) getEpochMessages: cutoff message lookup
      mockDb.single.mockResolvedValueOnce({ data: { id: 'prev', created_at: '2026-01-01T00:00:00Z' }, error: null })
      // 4) getEpochMessages: epoch messages query
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: epochMessages, error: null })
      )

      let capturedPrompt = ''
      global.fetch = vi.fn().mockImplementation(async (_url: string, opts: any) => {
        const body = JSON.parse(opts.body)
        capturedPrompt = body.messages[0].content
        return { ok: true, json: async () => ({ choices: [{ message: { content: 'Updated summary.' } }] }) }
      })

      const config = { recent_window: 20, compaction_threshold: 50, summary_model: 'anthropic/claude-haiku-4-5', kb_retrieval_enabled: false }
      await service.compactIfNeeded('conv-1', config, 'agent-1', 'proj-1', 'test-key')

      expect(capturedPrompt).toContain('Prior summary text.')
      expect(capturedPrompt).toContain('message 0')
      expect(mockDb.insert).toHaveBeenCalledWith(
        expect.objectContaining({ summary: 'Updated summary.' })
      )
    })

    it('always archives old turns regardless of kb_retrieval_enabled', async () => {
      const epochMessages = Array.from({ length: 50 }, (_, i) =>
        makeMessage(`m${i}`, i % 2 === 0 ? 'user' : 'assistant', `message ${i}`)
      )

      const mockDb = makeMockDb()
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: epochMessages, error: null })
      )

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Summary.' } }] }),
      })

      const archiveSpy = vi.spyOn(service, 'archiveOldTurns').mockResolvedValue()

      const config = { recent_window: 20, compaction_threshold: 50, summary_model: 'anthropic/claude-haiku-4-5', kb_retrieval_enabled: false }
      await service.compactIfNeeded('conv-1', config, 'agent-1', 'proj-1', 'test-key')

      expect(archiveSpy).toHaveBeenCalledWith(epochMessages, 'agent-1', 'conv-1', 'proj-1', 'test-key', 'anthropic/claude-haiku-4-5')
    })

    it('calls archiveOldTurns when kb_retrieval_enabled is true', async () => {
      const epochMessages = Array.from({ length: 50 }, (_, i) =>
        makeMessage(`m${i}`, i % 2 === 0 ? 'user' : 'assistant', `message ${i}`)
      )

      const mockDb = makeMockDb()
      // 1) compactIfNeeded: latest summary → null
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 2) getEpochMessages: latest summary → null
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 3) getEpochMessages: all messages query
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: epochMessages, error: null })
      )

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ choices: [{ message: { content: 'Summary.' } }] }),
      })

      const archiveSpy = vi.spyOn(service, 'archiveOldTurns').mockResolvedValue()

      const config = { recent_window: 20, compaction_threshold: 50, summary_model: 'anthropic/claude-haiku-4-5', kb_retrieval_enabled: true }
      await service.compactIfNeeded('conv-1', config, 'agent-1', 'proj-1', 'test-key')

      expect(archiveSpy).toHaveBeenCalledWith(epochMessages, 'agent-1', 'conv-1', 'proj-1', 'test-key', 'anthropic/claude-haiku-4-5')
    })
  })

  // ── getSummary ────────────────────────────────────────────────────────────

  describe('getSummary', () => {
    it('returns null when no summary exists', async () => {
      const mockDb = makeMockDb()
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      const result = await service.getSummary('conv-1')
      expect(result).toBeNull()
    })

    it('returns summary text when summary exists', async () => {
      const mockDb = makeMockDb()
      mockDb.single.mockResolvedValueOnce({ data: { summary: 'Old convo was about X.' }, error: null })
      const result = await service.getSummary('conv-1')
      expect(result).toBe('Old convo was about X.')
    })
  })

  // ── getEpochMessages ──────────────────────────────────────────────────────

  describe('getEpochMessages', () => {
    it('returns all messages when no prior compaction exists', async () => {
      const messages = [
        makeMessage('1', 'user', 'hello'),
        makeMessage('2', 'assistant', 'hi'),
      ]
      const mockDb = makeMockDb()
      // 1) Latest summary query → null (no prior compaction)
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 2) All messages query → messages
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: messages, error: null })
      )
      const result = await service.getEpochMessages('conv-1')
      expect(result).toEqual(messages)
    })

    it('returns only messages after compaction point', async () => {
      const cutoffMsg = { id: 'cutoff', created_at: '2026-01-10T00:00:00Z' }
      const epochMessages = [
        makeMessage('3', 'user', 'new msg'),
        makeMessage('4', 'assistant', 'response'),
      ]
      const mockDb = makeMockDb()
      // 1) Latest summary → has covers_up_to_message_id
      mockDb.single.mockResolvedValueOnce({
        data: { covers_up_to_message_id: 'cutoff' },
        error: null,
      })
      // 2) Fetch cutoff message's created_at
      mockDb.single.mockResolvedValueOnce({ data: cutoffMsg, error: null })
      // 3) Epoch messages query (after cutoff timestamp) → epochMessages
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: epochMessages, error: null })
      )
      const result = await service.getEpochMessages('conv-1')
      expect(result).toEqual(epochMessages)
    })

    it('falls back to all messages when cutoff message not found', async () => {
      const allMessages = [makeMessage('1', 'user', 'hello')]
      const mockDb = makeMockDb()
      // 1) Latest summary → has covers_up_to_message_id
      mockDb.single.mockResolvedValueOnce({
        data: { covers_up_to_message_id: 'missing-id' },
        error: null,
      })
      // 2) Fetch cutoff message → not found
      mockDb.single.mockResolvedValueOnce({ data: null, error: null })
      // 3) Fallback: all messages
      mockDb.then.mockImplementationOnce((resolve: (v: unknown) => void) =>
        resolve({ data: allMessages, error: null })
      )
      const result = await service.getEpochMessages('conv-1')
      expect(result).toEqual(allMessages)
    })
  })

  describe('storeMessage', () => {
    it('inserts message with correct fields', async () => {
      const mockDb = makeMockDb()
      mockDb.single.mockResolvedValueOnce({
        data: { id: 'm1', role: 'user', content: 'hello', metadata: {}, created_at: '' },
        error: null,
      })
      const msg = await service.storeMessage('conv-1', 'user', 'hello')
      expect(mockDb.insert).toHaveBeenCalledWith({
        conversation_id: 'conv-1', role: 'user', content: 'hello', metadata: {},
      })
      expect(msg.content).toBe('hello')
    })
  })
})

describe('retrieveMemoryKbHits with extra kb_ids', () => {
  it('searches memory KB plus each provided kb_id', async () => {
    vi.resetModules()
    const searchKbMock = vi.fn().mockResolvedValue([])
    vi.doMock('../kb/search.service.js', () => ({ searchKb: searchKbMock }))
    vi.doMock('../kb/kb.service.js', () => ({
      KbService: vi.fn().mockImplementation(() => ({
        getOrCreateMemoryKb: vi.fn().mockResolvedValue('mem-kb-id'),
      })),
    }))

    const { MemoryService } = await import('./memory.service.js')
    const svc = new MemoryService()
    await svc.retrieveMemoryKbHits('test query', 'agent-1', 'conv-1', 'proj-1', ['kb-a', 'kb-b'])

    // Called for memory KB + 2 user KBs = 3 times
    expect(searchKbMock).toHaveBeenCalledTimes(3)
    expect(searchKbMock).toHaveBeenCalledWith('mem-kb-id', 'test query', 3, '')
    expect(searchKbMock).toHaveBeenCalledWith('kb-a', 'test query', 3, '')
    expect(searchKbMock).toHaveBeenCalledWith('kb-b', 'test query', 3, '')
  })
})
