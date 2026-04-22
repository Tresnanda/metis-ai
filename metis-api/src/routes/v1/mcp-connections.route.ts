import type { FastifyInstance } from 'fastify'
import { createHash, randomBytes } from 'crypto'
import { getDb } from '../../db/client.js'

export function createMcpConnectionKey(): string {
  return 'metis_mcp_' + randomBytes(24).toString('base64url').slice(0, 32)
}

export function hashKey(key: string): string {
  return createHash('sha256').update(key).digest('hex')
}

export async function registerMcpConnectionRoutes(app: FastifyInstance) {
  // List connections (masked)
  app.get('/api/v1/mcp-connections', async (req) => {
    const db = getDb()
    const { data, error } = await db
      .from('mcp_connections')
      .select('id, name, key_suffix, created_at, last_used_at')
      .eq('project_id', req.project_id)
      .order('created_at', { ascending: false })
    if (error) throw error
    return { data }
  })

  // Create connection — returns full key once
  app.post<{ Body: { name: string } }>('/api/v1/mcp-connections', async (req, reply) => {
    const { name } = req.body
    if (!name?.trim()) return reply.status(400).send({ error: 'name is required' })

    const key = createMcpConnectionKey()
    const key_hash = hashKey(key)
    const key_suffix = key.slice(-4)

    const db = getDb()
    const { data, error } = await db
      .from('mcp_connections')
      .insert({ project_id: req.project_id, name: name.trim(), key_hash, key_suffix })
      .select('id, name, key_suffix, created_at')
      .single()
    if (error) throw error

    return reply.status(201).send({ data: { ...data, key } })
  })

  // Delete (revoke) connection
  app.delete<{ Params: { id: string } }>('/api/v1/mcp-connections/:id', async (req, reply) => {
    const db = getDb()
    const { error } = await db
      .from('mcp_connections')
      .delete()
      .eq('id', req.params.id)
      .eq('project_id', req.project_id)
    if (error) throw error
    return reply.status(204).send()
  })
}
