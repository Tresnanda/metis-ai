import { describe, it, expect, vi, beforeEach } from 'vitest'

const BUILDER_METHODS = ['from', 'select', 'eq', 'in', 'order', 'limit', 'gte', 'lte', 'insert', 'update', 'delete'] as const
const mockDb = {
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  in: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
  gte: vi.fn(),
  lte: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  single: vi.fn(),
}
vi.mock('../../db/client.js', () => ({ getDb: () => mockDb }))

import { handleMcpRequest, MCP_TOOLS } from './mcp.handler.js'

describe('MCP handler', () => {
  beforeEach(() => {
    // Reset everything (including queued .mockResolvedValueOnce) then reinstall builder defaults.
    vi.resetAllMocks()
    for (const m of BUILDER_METHODS) mockDb[m].mockReturnThis()
  })

  it('initialize returns server info and tool capabilities', async () => {
    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
      'proj-1'
    )
    expect(result.result).toBeDefined()
    const r = result.result as { serverInfo: { name: string }; capabilities: { tools: object } }
    expect(r.serverInfo.name).toBe('the-metis')
    expect(r.capabilities.tools).toBeDefined()
    expect(result.id).toBe(1)
  })

  it('tools/list returns all defined tools', async () => {
    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
      'proj-1'
    )
    const r = result.result as { tools: Array<{ name: string; inputSchema: object }> }
    expect(r.tools.length).toBeGreaterThan(10)
    expect(r.tools[0]).toHaveProperty('name')
    expect(r.tools[0]).toHaveProperty('inputSchema')
  })

  it('tools/call metis_list_agents returns agent list', async () => {
    mockDb.order.mockReturnValueOnce({ data: [{ id: 'a1', name: 'TestAgent' }], error: null })
    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'metis_list_agents', arguments: {} } },
      'proj-1'
    )
    const r = result.result as { content: Array<{ type: string; text: string }> }
    expect(r.content[0].type).toBe('text')
    const parsed = JSON.parse(r.content[0].text) as Array<{ name: string }>
    expect(parsed).toHaveLength(1)
    expect(parsed[0].name).toBe('TestAgent')
  })

  it('returns JSON-RPC error for unknown method', async () => {
    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 4, method: 'unknown/method', params: {} },
      'proj-1'
    )
    expect(result.error).toBeDefined()
    expect(result.error!.code).toBe(-32601)
  })

  it('returns JSON-RPC error for unknown tool', async () => {
    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'metis_nonexistent', arguments: {} } },
      'proj-1'
    )
    expect(result.error).toBeDefined()
    expect(result.error!.message).toContain('Unknown tool')
  })

  it('MCP_TOOLS contains all expected tool names', () => {
    const names = MCP_TOOLS.map(t => t.name)
    expect(names).toContain('metis_list_agents')
    expect(names).toContain('metis_list_runs')
    expect(names).toContain('metis_list_tools')
    expect(names).toContain('metis_list_kbs')
    expect(names).toContain('metis_list_secrets')
    expect(names).toContain('metis_reset_conversation')
  })

  it('tools/call metis_reset_conversation deletes conversation and memory KB', async () => {
    // Ownership check — returns valid conversation
    mockDb.single.mockResolvedValueOnce({ data: { id: 'uuid-1', conversation_id: 'conv-1' }, error: null })
    // Memory KB lookup — not found (PGRST116)
    mockDb.single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } })

    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'metis_reset_conversation', arguments: { conversation_id: 'conv-1' } } },
      'proj-1'
    )
    const r = result.result as { content: Array<{ type: string; text: string }> }
    expect(r.content[0].type).toBe('text')
    const parsed = JSON.parse(r.content[0].text) as { message: string }
    expect(parsed.message).toMatch(/reset|successfully/i)
  })

  it('metis_reset_conversation throws when conversation not found', async () => {
    // PGRST116 = Supabase "not found" for .single()
    mockDb.single.mockResolvedValueOnce({ data: null, error: { code: 'PGRST116' } })

    const res = await handleMcpRequest(
      { jsonrpc: '2.0', id: 11, method: 'tools/call', params: { name: 'metis_reset_conversation', arguments: { conversation_id: 'missing-conv' } } },
      'proj-1'
    ) as { error: { message: string } }
    expect(res.error).toBeDefined()
    expect(res.error.message).toMatch(/not found/i)
  })

  it('tools/call metis_get_run reshapes usage columns into a usage object', async () => {
    // run lookup
    mockDb.single.mockResolvedValueOnce({
      data: {
        id: 'run-1',
        agent_id: 'a1',
        status: 'completed',
        output: { message: 'ok' },
        trace: [],
        input_tokens: 100,
        output_tokens: 20,
        cached_input_tokens: 30,
        cost_usd: '0.00051',
        pricing_model_version: '2026-04-20',
      },
      error: null,
    })
    // ownership check
    mockDb.single.mockResolvedValueOnce({ data: { id: 'a1' }, error: null })

    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 20, method: 'tools/call', params: { name: 'metis_get_run', arguments: { run_id: 'run-1' } } },
      'proj-1'
    )
    const r = result.result as { content: Array<{ type: string; text: string }> }
    const parsed = JSON.parse(r.content[0].text) as Record<string, unknown>

    expect(parsed.usage).toEqual({
      input_tokens: 100,
      output_tokens: 20,
      cached_input_tokens: 30,
      cost_usd: 0.00051,
      pricing_model_version: '2026-04-20',
    })
    expect(parsed).not.toHaveProperty('input_tokens')
    expect(parsed).not.toHaveProperty('cost_usd')
    expect(parsed).not.toHaveProperty('pricing_model_version')
  })

  it('metis_get_run returns error when run belongs to a different project', async () => {
    // run lookup returns row
    mockDb.single.mockResolvedValueOnce({
      data: { id: 'run-x', agent_id: 'a-other', status: 'completed' },
      error: null,
    })
    // ownership check fails
    mockDb.single.mockResolvedValueOnce({ data: null, error: null })

    const res = await handleMcpRequest(
      { jsonrpc: '2.0', id: 21, method: 'tools/call', params: { name: 'metis_get_run', arguments: { run_id: 'run-x' } } },
      'proj-1'
    ) as { error: { message: string } }
    expect(res.error).toBeDefined()
    expect(res.error.message).toMatch(/not found/i)
  })

  it('MCP_TOOLS contains metis_get_agent_usage', () => {
    const names = MCP_TOOLS.map(t => t.name)
    expect(names).toContain('metis_get_agent_usage')
  })

  it('tools/call metis_get_agent_usage aggregates completed runs', async () => {
    // Ownership check uses default chain + .single()
    mockDb.single.mockResolvedValueOnce({ data: { id: 'a1' }, error: null })
    // Usage query uses a separate chain ending in .limit() → Promise
    const usageChain = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: [
          { input_tokens: 100, output_tokens: 20, cached_input_tokens: 30, cost_usd: '0.00051', completed_at: '2026-04-19T10:00:00Z' },
          { input_tokens: 100, output_tokens: 20, cached_input_tokens: 30, cost_usd: '0.00051', completed_at: '2026-04-19T11:00:00Z' },
        ],
        error: null,
      }),
    }
    // First .from() call (ownership) → default mockDb chain; second → usageChain
    mockDb.from
      .mockReturnValueOnce(mockDb as never)
      .mockReturnValueOnce(usageChain as never)

    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 30, method: 'tools/call', params: { name: 'metis_get_agent_usage', arguments: { agent_id: 'a1' } } },
      'proj-1'
    )
    const r = result.result as { content: Array<{ type: string; text: string }> }
    const parsed = JSON.parse(r.content[0].text) as { total_runs: number; total_cost_usd: number; by_day: Array<{ day: string }>; truncated: boolean }
    expect(parsed.total_runs).toBe(2)
    expect(parsed.total_cost_usd).toBeCloseTo(0.00102, 6)
    expect(parsed.by_day).toHaveLength(1)
    expect(parsed.by_day[0].day).toBe('2026-04-19')
    expect(parsed.truncated).toBe(false)
  })

  it('metis_get_agent_usage returns error when agent is not in caller project', async () => {
    // ownership check fails
    mockDb.single.mockResolvedValueOnce({ data: null, error: null })

    const res = await handleMcpRequest(
      { jsonrpc: '2.0', id: 31, method: 'tools/call', params: { name: 'metis_get_agent_usage', arguments: { agent_id: 'a-other' } } },
      'proj-1'
    ) as { error: { message: string } }
    expect(res.error).toBeDefined()
    expect(res.error.message).toMatch(/not found/i)
  })

  it('metis_list_runs scopes to the caller project agents', async () => {
    // agents lookup for project — await without .single()
    const agentsChain = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      then(resolve: (v: unknown) => void) {
        resolve({ data: [{ id: 'a1' }, { id: 'a2' }], error: null })
      },
    }
    mockDb.from.mockReturnValueOnce(agentsChain as never)

    // runs query — awaited after .order()
    const runsChain = {
      from: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({
        data: [{ id: 'run-1', agent_id: 'a1', status: 'completed', started_at: '2026-04-20T00:00:00Z', completed_at: '2026-04-20T00:01:00Z' }],
        error: null,
      }),
    }
    mockDb.from.mockReturnValueOnce(runsChain as never)

    const result = await handleMcpRequest(
      { jsonrpc: '2.0', id: 40, method: 'tools/call', params: { name: 'metis_list_runs', arguments: {} } },
      'proj-1'
    )
    const r = result.result as { content: Array<{ type: string; text: string }> }
    const parsed = JSON.parse(r.content[0].text) as Array<{ id: string }>
    expect(parsed).toHaveLength(1)
    expect(runsChain.in).toHaveBeenCalledWith('agent_id', ['a1', 'a2'])
  })
})
