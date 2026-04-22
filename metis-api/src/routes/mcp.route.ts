import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { createHash } from 'crypto'
import { getDb } from '../db/client.js'
import { handleMcpRequest, MCP_TOOLS } from '../modules/mcp-server/mcp.handler.js'

async function resolveProjectFromMcpKey(key: string): Promise<string | null> {
  const keyHash = createHash('sha256').update(key).digest('hex')
  const db = getDb()
  const { data } = await db
    .from('mcp_connections')
    .select('id, project_id')
    .eq('key_hash', keyHash)
    .single()
  if (!data) return null
  // Update last_used_at asynchronously.
  void db.from('mcp_connections').update({ last_used_at: new Date().toISOString() }).eq('id', data.id)
  return (data as { id: string; project_id: string }).project_id
}

export async function registerMcpRoute(app: FastifyInstance) {
  // HEAD /mcp — liveness probe (Claude Code sends this before connecting); no auth required
  app.head('/mcp', async (_req, reply) => {
    return reply.status(200).send()
  })

  // GET /mcp — manifest; return 405 for SSE probes from MCP clients
  app.get('/mcp', async (req, reply) => {
    const accept = (req.headers.accept as string) ?? ''
    if (accept.includes('text/event-stream')) {
      return reply.status(405).send({ error: 'SSE not supported; use POST for all requests' })
    }
    return reply.send({
      name: 'the-metis',
      version: '1.0.0',
      description: 'The Metis AI Agent Platform MCP Server',
      tools: MCP_TOOLS,
    })
  })

  // POST /mcp — JSON-RPC 2.0 handler
  app.post<{ Body: unknown; Querystring: { key?: string } }>('/mcp', async (req: FastifyRequest, reply: FastifyReply) => {
    const fromHeader = ((req.headers.authorization as string) ?? '').replace(/^Bearer\s+/i, '')
    const fromQuery = (req.query as { key?: string }).key ?? ''
    const raw = fromHeader || fromQuery
    if (!raw) return reply.status(401).send({ error: 'Missing Authorization header' })

    const projectId = await resolveProjectFromMcpKey(raw)
    if (!projectId) return reply.status(401).send({ error: 'Invalid MCP key' })

    const body = req.body as Record<string, unknown>
    if (!body || typeof body !== 'object' || body.jsonrpc !== '2.0') {
      return reply.status(400).send({ error: 'Invalid JSON-RPC request' })
    }

    const result = await handleMcpRequest(body as unknown as Parameters<typeof handleMcpRequest>[0], projectId)
    if (result === null) return reply.status(202).send()
    return reply.send(result)
  })
}
