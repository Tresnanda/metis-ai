import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../db/client.js', () => ({ getDb: vi.fn() }))
vi.mock('../memory/memory.service.js', () => ({
  MemoryService: vi.fn().mockImplementation(() => ({
    ensureConversation: vi.fn().mockResolvedValue(undefined),
    getEpochMessages: vi.fn().mockResolvedValue([]),
    assembleMessages: vi.fn().mockReturnValue([
      { role: 'system', content: 'You are Alice.' },
      { role: 'user', content: 'hey' },
    ]),
    storeMessage: vi.fn().mockResolvedValue({ id: 'm1' }),
    compactIfNeeded: vi.fn().mockResolvedValue(undefined),
    getSummary: vi.fn().mockResolvedValue(null),
    retrieveMemoryKbHits: vi.fn().mockResolvedValue([]),
  })),
}))
vi.mock('../secrets/secrets.service.js', () => ({
  SecretsService: vi.fn().mockImplementation(() => ({
    getSecrets: vi.fn().mockResolvedValue({ OPENROUTER_API_KEY: 'sk-or-test' }),
  })),
}))
vi.mock('../tool-runner/tool-runner.js', () => ({
  ToolRunner: vi.fn().mockImplementation(() => ({
    runTool: vi.fn().mockResolvedValue({ steps: {}, final_output: { answer: 'tool result' } }),
  })),
}))
vi.mock('../tool-runner/steps/llm.step.js', () => ({
  runLLMWithTools: vi.fn().mockResolvedValue({
    content: '{"type":1,"message":"hey handsome"}',
    tool_calls: null,
    model: 'anthropic/claude-sonnet-4-6',
    usage: { prompt_tokens: 100, completion_tokens: 20 },
    raw: {
      model: 'anthropic/claude-sonnet-4-6',
      usage: {
        prompt_tokens: 100,
        completion_tokens: 20,
        prompt_tokens_details: { cached_tokens: 30 },
      },
    },
  }),
  interpolate: vi.fn().mockImplementation((s: string) => s),
}))

import { getDb } from '../../db/client.js'
import { Orchestrator } from './orchestrator.js'

const baseAgent = {
  id: 'agent-1',
  project_id: 'proj-1',
  instructions: 'You are Alice.',
  model: 'anthropic/claude-sonnet-4-6',
  temperature: 0,
  max_iterations: 10,
  action_behaviour: 'always-ask',
  output_schema: null,
  output_mode: 'json',
  memory_config: {
    recent_window: 20,
    compaction_threshold: 50,
    kb_retrieval_enabled: false,
  },
}

function makeDb(agentData = baseAgent, agentTools: unknown[] = []) {
  const db = {
    from: vi.fn().mockImplementation((table: string) => {
      if (table === 'agents') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          single: vi.fn().mockResolvedValue({ data: agentData, error: null }),
        }
      }
      if (table === 'agent_tools') {
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          order: vi.fn().mockResolvedValue({ data: agentTools, error: null }),
        }
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: null }),
      }
    }),
  }
  return db
}

describe('Orchestrator', () => {
  beforeEach(async () => {
    vi.resetAllMocks()

    // Restore MemoryService mock implementation after reset
    const { MemoryService } = await import('../memory/memory.service.js')
    vi.mocked(MemoryService).mockImplementation(() => ({
      ensureConversation: vi.fn().mockResolvedValue(undefined),
      getEpochMessages: vi.fn().mockResolvedValue([]),
      assembleMessages: vi.fn().mockReturnValue([
        { role: 'system', content: 'You are Alice.' },
        { role: 'user', content: 'hey' },
      ]),
      storeMessage: vi.fn().mockResolvedValue({ id: 'm1' }),
      compactIfNeeded: vi.fn().mockResolvedValue(undefined),
      getSummary: vi.fn().mockResolvedValue(null),
      retrieveMemoryKbHits: vi.fn().mockResolvedValue([]),
    }) as any)

    // Restore SecretsService mock implementation after reset
    const { SecretsService } = await import('../secrets/secrets.service.js')
    vi.mocked(SecretsService).mockImplementation(() => ({
      getSecrets: vi.fn().mockResolvedValue({ OPENROUTER_API_KEY: 'sk-or-test' }),
    }) as any)

    // Restore ToolRunner mock implementation after reset
    const { ToolRunner } = await import('../tool-runner/tool-runner.js')
    vi.mocked(ToolRunner).mockImplementation(() => ({
      runTool: vi.fn().mockResolvedValue({ steps: {}, final_output: { answer: 'tool result' } }),
    }) as any)

    // Restore runLLMWithTools base mock after reset
    const { runLLMWithTools } = await import('../tool-runner/steps/llm.step.js')
    vi.mocked(runLLMWithTools).mockResolvedValue({
      content: '{"type":1,"message":"hey handsome"}',
      tool_calls: null,
      model: 'anthropic/claude-sonnet-4-6',
      usage: { prompt_tokens: 100, completion_tokens: 20 },
      raw: {
        model: 'anthropic/claude-sonnet-4-6',
        usage: {
          prompt_tokens: 100,
          completion_tokens: 20,
          prompt_tokens_details: { cached_tokens: 30 },
        },
      },
    })

    vi.mocked(getDb).mockReturnValue(makeDb() as any)
  })

  it('returns parsed AgentResponse when LLM gives final answer immediately', async () => {
    const orchestrator = new Orchestrator()
    const result = await orchestrator.run({
      agentId: 'agent-1',
      projectId: 'proj-1',
      conversationId: 'c1',
      userMessage: 'hey',
      params: {},
    })
    expect((result.response as any).type).toBe(1)
    expect(result.response.message).toBe('hey handsome')
    expect(result.trace).toBeInstanceOf(Array)
    expect(result.trace.length).toBeGreaterThanOrEqual(1)
  })

  it('executes a tool_call and loops back to get final answer', async () => {
    const { runLLMWithTools } = await import('../tool-runner/steps/llm.step.js')
    vi.mocked(runLLMWithTools)
      .mockResolvedValueOnce({
        content: null,
        tool_calls: [{
          id: 'call_1',
          type: 'function',
          function: { name: 'search_tool', arguments: '{"query":"test"}' },
        }],
        model: 'x',
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      })
      .mockResolvedValueOnce({
        content: '{"type":1,"message":"found it"}',
        tool_calls: null,
        model: 'x',
        usage: { prompt_tokens: 20, completion_tokens: 8 },
      })

    const tool = {
      id: 't1', project_id: 'proj-1', name: 'search_tool', description: 'searches',
      input_schema: {}, output_schema: {}, steps: [], created_at: '', updated_at: '',
    }
    vi.mocked(getDb).mockReturnValue(makeDb(baseAgent, [
      { auto_execute: false, default_params: {}, execution_order: 0, tool },
    ]) as any)

    const orchestrator = new Orchestrator()
    const result = await orchestrator.run({
      agentId: 'agent-1',
      projectId: 'proj-1',
      conversationId: 'c1',
      userMessage: 'search for test',
      params: {},
    })
    expect(result.response.message).toBe('found it')
    expect(runLLMWithTools).toHaveBeenCalledTimes(2)
  })

  it('returns fallback when max_iterations exceeded', async () => {
    const { runLLMWithTools } = await import('../tool-runner/steps/llm.step.js')
    vi.mocked(runLLMWithTools).mockResolvedValue({
      content: null,
      tool_calls: [{
        id: 'call_x',
        type: 'function',
        function: { name: 'loop_tool', arguments: '{}' },
      }],
      model: 'x',
      usage: { prompt_tokens: 5, completion_tokens: 5 },
    })

    const tool = {
      id: 't1', project_id: 'proj-1', name: 'loop_tool', description: 'loops',
      input_schema: {}, output_schema: {}, steps: [], created_at: '', updated_at: '',
    }
    vi.mocked(getDb).mockReturnValue(makeDb(
      { ...baseAgent, max_iterations: 3 },
      [{ auto_execute: false, default_params: {}, execution_order: 0, tool }]
    ) as any)

    const orchestrator = new Orchestrator()
    const result = await orchestrator.run({
      agentId: 'agent-1',
      projectId: 'proj-1',
      conversationId: 'c1',
      userMessage: 'loop',
      params: {},
    })
    expect(result.response.message).toContain('maximum')
    expect(runLLMWithTools).toHaveBeenCalledTimes(3)
  })

  it('retries with correction prompt when output fails schema validation', async () => {
    const { runLLMWithTools } = await import('../tool-runner/steps/llm.step.js')
    vi.mocked(runLLMWithTools)
      .mockResolvedValueOnce({
        content: 'not json at all',
        tool_calls: null,
        model: 'x',
        usage: { prompt_tokens: 0, completion_tokens: 0 },
      })
      .mockResolvedValueOnce({
        content: '{"type":1,"message":"corrected"}',
        tool_calls: null,
        model: 'x',
        usage: { prompt_tokens: 0, completion_tokens: 0 },
      })

    vi.mocked(getDb).mockReturnValue(makeDb({
      ...baseAgent,
      output_schema: {
        type: 'object',
        required: ['type', 'message'],
        properties: { type: { type: 'number' }, message: { type: 'string' } },
      },
    } as any) as any)

    const orchestrator = new Orchestrator()
    const result = await orchestrator.run({
      agentId: 'agent-1',
      projectId: 'proj-1',
      conversationId: 'c1',
      userMessage: 'hi',
      params: {},
    })
    expect(result.response.message).toBe('corrected')
    expect(runLLMWithTools).toHaveBeenCalledTimes(2)
  })

  it('throws when agent not found', async () => {
    vi.mocked(getDb).mockReturnValue({
      from: vi.fn().mockImplementation(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: null, error: { message: 'not found' } }),
      })),
    } as any)

    const orchestrator = new Orchestrator()
    await expect(
      orchestrator.run({ agentId: 'missing', projectId: 'p1', conversationId: 'c1', userMessage: 'hi', params: {} })
    ).rejects.toThrow('Agent not found')
  })

  it('runs auto-execute tools before the LLM call', async () => {
    const { ToolRunner } = await import('../tool-runner/tool-runner.js')
    const mockRunTool = vi.fn().mockResolvedValue({ steps: {}, final_output: { preloaded: true } })
    vi.mocked(ToolRunner).mockImplementation(() => ({ runTool: mockRunTool }) as any)

    const autoTool = {
      id: 't2', project_id: 'proj-1', name: 'preload_tool', description: 'auto',
      input_schema: {}, output_schema: {}, steps: [], created_at: '', updated_at: '',
    }
    vi.mocked(getDb).mockReturnValue(makeDb(baseAgent, [
      { auto_execute: true, default_params: {}, execution_order: 0, tool: autoTool },
    ]) as any)

    const orchestrator = new Orchestrator()
    await orchestrator.run({ agentId: 'agent-1', projectId: 'proj-1', conversationId: 'c1', userMessage: 'hi', params: {} })
    expect(mockRunTool).toHaveBeenCalledOnce()
  })

  it('passes empty toolDefs when action_behaviour is never-ask', async () => {
    const { runLLMWithTools } = await import('../tool-runner/steps/llm.step.js')
    const tool = {
      id: 't1', project_id: 'proj-1', name: 'some_tool', description: 'tool',
      input_schema: {}, output_schema: {}, steps: [], created_at: '', updated_at: '',
    }
    vi.mocked(getDb).mockReturnValue(makeDb(
      { ...baseAgent, action_behaviour: 'never-ask' },
      [{ auto_execute: false, default_params: {}, execution_order: 0, tool }]
    ) as any)

    const orchestrator = new Orchestrator()
    await orchestrator.run({ agentId: 'agent-1', projectId: 'proj-1', conversationId: 'c1', userMessage: 'hi', params: {} })
    // runLLMWithTools should have been called with empty tools array
    expect(runLLMWithTools).toHaveBeenCalledWith(
      expect.any(Array),
      expect.any(String),
      expect.any(Number),
      [],
      'sk-or-test',
      { base_url: undefined }
    )
  })

  it('attaches normalized usage + cost to LLM_STEP trace entries', async () => {
    vi.mocked(getDb).mockReturnValue(makeDb() as unknown as ReturnType<typeof getDb>)

    const orch = new Orchestrator()
    const result = await orch.run({
      agentId: 'agent-1',
      projectId: 'proj-1',
      conversationId: 'conv-1',
      userMessage: 'hello',
      params: {},
    })

    const llmTrace = result.trace.find(t => t.step_type === 'LLM_STEP')
    expect(llmTrace?.usage).toBeDefined()
    expect(llmTrace?.usage?.model).toBe('anthropic/claude-sonnet-4-6')
    expect(llmTrace?.usage?.input_tokens).toBe(100)
    expect(llmTrace?.usage?.output_tokens).toBe(20)
    expect(llmTrace?.usage?.cached_input_tokens).toBe(30)
    expect(typeof llmTrace?.usage?.cost_usd).toBe('number')
    expect(llmTrace?.usage?.cost_usd).toBeGreaterThan(0)
    expect(llmTrace?.usage?.pricing_model_version).toBe('2026-04-20')
  })
})
