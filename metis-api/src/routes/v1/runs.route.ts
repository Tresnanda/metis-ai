import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import { shapeRun } from '../../modules/pricing/run-shape.js'
import { aggregateAgentUsage, assertAgentInProject, queryAgentUsageRows } from '../../modules/pricing/agent-usage.js'

async function listProjectAgentIds(db: ReturnType<typeof getDb>, projectId: string): Promise<string[]> {
  const { data, error } = await db.from('agents').select('id').eq('project_id', projectId)
  if (error) throw error
  return (data ?? []).map((a: { id: string }) => a.id)
}

export async function registerRunRoutes(app: FastifyInstance) {
  app.get<{ Querystring: { agent_id?: string; conversation_id?: string; limit?: string } }>('/api/v1/runs', async (req) => {
    const db = getDb()
    const limitRaw = parseInt(String(req.query.limit ?? '50'), 10)
    const limit = Math.min(isNaN(limitRaw) ? 50 : limitRaw, 200)

    const agentIds = await listProjectAgentIds(db, req.project_id)
    if (agentIds.length === 0) return { data: [] }
    if (req.query.agent_id && !agentIds.includes(req.query.agent_id)) return { data: [] }

    let query = db
      .from('agent_runs')
      .select('id, agent_id, conversation_id, status, started_at, completed_at, output, trace, input_tokens, output_tokens, cached_input_tokens, cost_usd, pricing_model_version')
      .in('agent_id', req.query.agent_id ? [req.query.agent_id] : agentIds)
    if (req.query.conversation_id) query = query.eq('conversation_id', req.query.conversation_id)
    const { data, error } = await query.order('started_at', { ascending: false }).limit(limit)
    if (error) throw error
    return { data: (data ?? []).map(shapeRun) }
  })

  app.get<{ Params: { id: string } }>('/api/v1/runs/:id', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db.from('agent_runs').select('*').eq('id', req.params.id).single()
    if (error || !data) return reply.status(404).send({ error: 'Run not found' })
    const ok = await assertAgentInProject(db, data.agent_id as string, req.project_id)
    if (!ok) return reply.status(404).send({ error: 'Run not found' })
    return { data: shapeRun(data) }
  })

  app.get<{
    Params: { id: string }
    Querystring: { from?: string; to?: string }
  }>('/api/v1/agents/:id/usage', async (req, reply) => {
    try {
      const db = getDb()
      const ok = await assertAgentInProject(db, req.params.id, req.project_id)
      if (!ok) return reply.status(404).send({ error: 'Agent not found' })
      const { rows, truncated } = await queryAgentUsageRows(
        db,
        req.params.id,
        req.query.from ?? null,
        req.query.to ?? null,
      )
      return { data: aggregateAgentUsage(rows, truncated) }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      return reply.status(500).send({ error: message })
    }
  })
}
