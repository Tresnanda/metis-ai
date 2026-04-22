import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import { agentRunQueue } from '../../queue/agent-run.queue.js'
import type { AgentRunJob } from '../../types.js'

function interpolateTemplate(template: string, params: Record<string, unknown>): string {
  return template.replace(/\{\{(?:params\.)?(\w+)\}\}/g, (_, key) => {
    return params[key] != null ? String(params[key]) : `{{${key}}}`
  })
}

export async function registerWebhookRoutes(app: FastifyInstance) {
  // GET — verification ping
  app.get<{ Params: { token: string } }>(
    '/api/v1/webhooks/:token',
    async (req, reply) => {
      const db = getDb()
      const { data: trigger } = await db
        .from('agent_triggers')
        .select('id')
        .eq('webhook_token', req.params.token)
        .eq('enabled', true)
        .single()
      if (!trigger) return reply.status(404).send({ error: 'Webhook not found' })
      return { ok: true, trigger_id: trigger.id }
    }
  )

  // POST — fire the trigger
  app.post<{ Params: { token: string }; Body: Record<string, unknown> }>(
    '/api/v1/webhooks/:token',
    async (req, reply) => {
      const db = getDb()
      const { data: trigger } = await db
        .from('agent_triggers')
        .select('*, agent:agents(id, project_id)')
        .eq('webhook_token', req.params.token)
        .eq('enabled', true)
        .single()

      if (!trigger) return reply.status(404).send({ error: 'Webhook not found or disabled' })

      const agent = trigger.agent as { id: string; project_id: string }
      const paramsMapping = (trigger.config as Record<string, unknown>)?.params_mapping ?? 'body'

      let params: Record<string, unknown> = {}
      if (paramsMapping === 'body') params = (req.body ?? {}) as Record<string, unknown>
      else if (paramsMapping === 'query') params = (req.query ?? {}) as Record<string, unknown>
      else if (paramsMapping === 'headers') params = req.headers as Record<string, unknown>

      const userMessage = trigger.message_template
        ? interpolateTemplate(trigger.message_template, params)
        : JSON.stringify(req.body ?? {})

      const conversationId = `${agent.project_id}_${agent.id}_trigger_${trigger.id}_${Date.now()}`

      const { data: run, error: runError } = await db
        .from('agent_runs')
        .insert({
          agent_id: agent.id,
          conversation_id: conversationId,
          status: 'queued',
          input: { message: userMessage, params, trigger_id: trigger.id, trigger_name: trigger.name },
          trigger_id: trigger.id,
        })
        .select('id')
        .single()
      if (runError || !run) return reply.status(500).send({ error: 'Failed to create run' })

      const jobData: AgentRunJob = {
        runId: run.id,
        agentId: agent.id,
        projectId: agent.project_id,
        conversationId,
        userMessage,
        params,
        triggerId: trigger.id,
      }
      await agentRunQueue.add('agent-run', jobData)

      await db.from('agent_triggers').update({ last_fired_at: new Date().toISOString() }).eq('id', trigger.id)

      return reply.status(202).send({ data: { run_id: run.id, trigger_id: trigger.id } })
    }
  )
}
