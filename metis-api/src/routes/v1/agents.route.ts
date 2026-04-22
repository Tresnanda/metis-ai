import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { getDb } from '../../db/client.js'
import type { Agent } from '../../types.js'

export async function registerAgentRoutes(app: FastifyInstance) {
  const verifyAgentOwnership = async (req: FastifyRequest<{ Params: { agentId: string } }>, reply: FastifyReply) => {
    const db = getDb()
    const { data } = await db
      .from('agents')
      .select('id')
      .eq('id', req.params.agentId)
      .eq('project_id', req.project_id)
      .single()
    if (!data) {
      return reply.status(403).send({ error: 'Agent not found or access denied' })
    }
  }
  app.get('/api/v1/agents', async (req) => {
    const db = getDb()
    const { data, error } = await db.from('agents').select('*').eq('project_id', req.project_id)
    if (error) throw error
    return { data }
  })

  app.get<{ Params: { id: string } }>('/api/v1/agents/:id', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db.from('agents').select('*').eq('id', req.params.id).eq('project_id', req.project_id).single()
    if (error || !data) return reply.status(404).send({ error: 'Agent not found' })
    return { data }
  })

  app.post<{ Body: Partial<Agent> }>('/api/v1/agents', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('agents')
      .insert({ ...req.body, project_id: req.project_id })
      .select()
      .single()
    if (error) throw error
    return reply.status(201).send({ data })
  })

  app.patch<{ Params: { id: string }; Body: Partial<Agent> }>('/api/v1/agents/:id', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('agents')
      .update({ ...req.body, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('project_id', req.project_id)
      .select()
      .single()
    if (error || !data) return reply.status(404).send({ error: 'Agent not found' })
    return { data }
  })

  app.delete<{ Params: { id: string } }>('/api/v1/agents/:id', async (req, reply) => {
    const db = getDb()
    const { error } = await db.from('agents').delete().eq('id', req.params.id).eq('project_id', req.project_id)
    if (error) throw error
    return reply.status(204).send()
  })

  app.post<{ Params: { id: string } }>('/api/v1/agents/:id/publish', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('agents')
      .update({ published: true, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('project_id', req.project_id)
      .select('id, published')
      .single()
    if (error || !data) return reply.status(404).send({ error: 'Agent not found' })
    return { data }
  })

  app.post<{ Params: { id: string } }>('/api/v1/agents/:id/unpublish', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('agents')
      .update({ published: false, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('project_id', req.project_id)
      .select('id, published')
      .single()
    if (error || !data) return reply.status(404).send({ error: 'Agent not found' })
    return { data }
  })

  // --- Agent Tools ---

  // GET /api/v1/agents/:agentId/tools
  app.get<{ Params: { agentId: string } }>('/api/v1/agents/:agentId/tools', { preHandler: [verifyAgentOwnership] }, async (req) => {
    const db = getDb()
    const { data, error } = await db
      .from('agent_tools')
      .select('auto_execute, default_params, execution_order, tool:tools(*)')
      .eq('agent_id', req.params.agentId)
      .order('execution_order', { ascending: true })
    if (error) throw error
    return { data: data ?? [] }
  })

  // POST /api/v1/agents/:agentId/tools  — attach a tool
  app.post<{
    Params: { agentId: string }
    Body: { tool_id: string; auto_execute?: boolean; default_params?: Record<string, unknown>; execution_order?: number }
  }>('/api/v1/agents/:agentId/tools', { preHandler: [verifyAgentOwnership] }, async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('agent_tools')
      .insert({
        agent_id: req.params.agentId,
        tool_id: req.body.tool_id,
        auto_execute: req.body.auto_execute ?? false,
        default_params: req.body.default_params ?? {},
        execution_order: req.body.execution_order ?? 0,
      })
      .select('auto_execute, default_params, execution_order, tool:tools(*)')
      .single()
    if (error) throw error
    return reply.status(201).send({ data })
  })

  // PATCH /api/v1/agents/:agentId/tools/:toolId  — update auto_execute / default_params
  app.patch<{
    Params: { agentId: string; toolId: string }
    Body: { auto_execute?: boolean; default_params?: Record<string, unknown>; execution_order?: number }
  }>('/api/v1/agents/:agentId/tools/:toolId', { preHandler: [verifyAgentOwnership] }, async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('agent_tools')
      .update(req.body)
      .eq('agent_id', req.params.agentId)
      .eq('tool_id', req.params.toolId)
      .select('auto_execute, default_params, execution_order, tool:tools(*)')
      .single()
    if (error || !data) return reply.status(404).send({ error: 'Agent tool not found' })
    return { data }
  })

  // DELETE /api/v1/agents/:agentId/tools/:toolId  — detach a tool
  app.delete<{ Params: { agentId: string; toolId: string } }>(
    '/api/v1/agents/:agentId/tools/:toolId',
    { preHandler: [verifyAgentOwnership] },
    async (req, reply) => {
      const db = getDb()
      const { error } = await db
        .from('agent_tools')
        .delete()
        .eq('agent_id', req.params.agentId)
        .eq('tool_id', req.params.toolId)
      if (error) throw error
      return reply.status(204).send()
    }
  )
}
