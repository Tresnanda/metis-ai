import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../db/client.js', () => ({ getDb: vi.fn() }))
vi.mock('./connection.js', () => ({ getRedisConnection: vi.fn(() => ({})) }))

// Capture the processor function BullMQ would call
let capturedProcessor: ((job: { data: unknown }) => Promise<unknown>) | null = null
vi.mock('bullmq', () => ({
  Worker: vi.fn().mockImplementation((_name: string, processor: (job: { data: unknown }) => Promise<unknown>) => {
    capturedProcessor = processor
    return { close: vi.fn() }
  }),
}))

vi.mock('../modules/orchestrator/orchestrator.js', () => ({
  Orchestrator: vi.fn().mockImplementation(() => ({
    run: vi.fn().mockResolvedValue({
      response: { type: 1, message: 'done' },
      trace: [
        {
          step_name: 'reasoning',
          step_type: 'LLM_STEP',
          input: null,
          output: null,
          duration_ms: 10,
          timestamp: '2026-04-20T00:00:00.000Z',
          usage: {
            model: 'anthropic/claude-sonnet-4-6',
            input_tokens: 100,
            output_tokens: 20,
            cached_input_tokens: 30,
            cost_usd: 0.00051,
            pricing_model_version: '2026-04-20',
          },
        },
      ],
    }),
  })),
}))

import { getDb } from '../db/client.js'
import { initWorker } from './agent-run.worker.js'

describe('agent-run worker', () => {
  let updatePayloads: Array<Record<string, unknown>>

  beforeEach(() => {
    updatePayloads = []
    const update = vi.fn().mockImplementation((payload: Record<string, unknown>) => {
      updatePayloads.push(payload)
      return { eq: vi.fn().mockResolvedValue({ data: null, error: null }) }
    })
    vi.mocked(getDb).mockReturnValue({
      from: vi.fn().mockReturnValue({ update }),
    } as never)

    capturedProcessor = null
    initWorker()
  })

  it('persists aggregated usage fields on successful run', async () => {
    if (!capturedProcessor) throw new Error('processor not captured')

    await capturedProcessor({
      data: {
        runId: 'r1',
        agentId: 'a1',
        projectId: 'p1',
        conversationId: 'c1',
        userMessage: 'hi',
        params: {},
      },
    })

    const completedPayload = updatePayloads.find(p => p.status === 'completed')
    expect(completedPayload).toBeDefined()
    expect(completedPayload).toMatchObject({
      status: 'completed',
      input_tokens: 100,
      output_tokens: 20,
      cached_input_tokens: 30,
      cost_usd: 0.00051,
      pricing_model_version: '2026-04-20',
    })
  })
})
