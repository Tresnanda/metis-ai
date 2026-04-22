import { describe, it, expect, vi, beforeEach } from 'vitest'
import { runMCPStep } from './mcp.step.js'
import type { StepContext } from '../../../types.js'

const ctx: StepContext = {
  steps: {},
  secrets: { MCP_KEY: 'secret-token' },
  params: {},
}

describe('runMCPStep', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  it('calls the MCP server with tools/call and returns text content', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        result: { content: [{ type: 'text', text: 'result from mcp' }] },
        id: 1,
      }),
    } as Response)

    const result = await runMCPStep(
      {
        server_url: 'http://mcp.example.com',
        auth: '{{secrets.MCP_KEY}}',
        tool_name: 'search',
        params: { query: 'hello' },
      },
      ctx
    )

    expect(result.content).toBe('result from mcp')
    expect(fetch).toHaveBeenCalledWith(
      'http://mcp.example.com',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({ Authorization: 'Bearer secret-token' }),
      })
    )
  })

  it('joins multiple text content blocks', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        result: {
          content: [
            { type: 'text', text: 'part one' },
            { type: 'text', text: 'part two' },
          ],
        },
        id: 1,
      }),
    } as Response)

    const result = await runMCPStep(
      { server_url: 'http://x.com', tool_name: 'foo', params: {} },
      ctx
    )
    expect(result.content).toBe('part one\npart two')
  })

  it('throws when server returns an error response', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        error: { message: 'tool not found' },
        id: 1,
      }),
    } as Response)

    await expect(
      runMCPStep({ server_url: 'http://x.com', tool_name: 'bad', params: {} }, ctx)
    ).rejects.toThrow('MCP error: tool not found')
  })

  it('throws when HTTP request fails', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => 'Internal Server Error',
    } as unknown as Response)

    await expect(
      runMCPStep({ server_url: 'http://x.com', tool_name: 'foo', params: {} }, ctx)
    ).rejects.toThrow('MCP server error 500: Internal Server Error')
  })

  it('returns empty string when result has no content', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        jsonrpc: '2.0',
        result: {},
        id: 1,
      }),
    } as Response)

    const result = await runMCPStep(
      { server_url: 'http://x.com', tool_name: 'foo', params: {} },
      ctx
    )
    expect(result.content).toBe('')
  })

  it('throws when response is not valid JSON', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: true,
      json: async () => { throw new SyntaxError('Unexpected token') },
    } as unknown as Response)

    await expect(
      runMCPStep({ server_url: 'http://x.com', tool_name: 'foo', params: {} }, ctx)
    ).rejects.toThrow('Failed to parse MCP response as JSON')
  })
})
