import { randomBytes } from 'crypto'
import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import { scheduleQueue } from '../../queue/trigger-schedule.queue.js'
import type { AgentTrigger } from '../../types.js'

async function registerScheduleJob(triggerId: string, cron: string): Promise<void> {
  await scheduleQueue.add(
    `schedule:${triggerId}`,
    { triggerId },
    { repeat: { pattern: cron }, jobId: `trigger-${triggerId}` }
  )
}

async function removeScheduleJob(triggerId: string): Promise<void> {
  const repeatableJobs = await scheduleQueue.getRepeatableJobs()
  const existing = repeatableJobs.find(j => j.id === `trigger-${triggerId}`)
  if (existing) await scheduleQueue.removeRepeatableByKey(existing.key)
}

export async function registerTriggerCrudRoutes(app: FastifyInstance) {
  // List triggers for an agent
  app.get<{ Params: { agentId: string } }>(
    '/api/v1/agents/:agentId/triggers',
    async (req) => {
      const db = getDb()
      const { data, error } = await db
        .from('agent_triggers')
        .select('*')
        .eq('agent_id', req.params.agentId)
        .eq('project_id', req.project_id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return { data: data ?? [] }
    }
  )

  // Create trigger
  app.post<{ Params: { agentId: string }; Body: Partial<AgentTrigger> }>(
    '/api/v1/agents/:agentId/triggers',
    async (req, reply) => {
      const db = getDb()
      const { type, name, config, callback_url, message_template } = req.body

      if (!type || !['webhook', 'schedule'].includes(type)) {
        return reply.status(400).send({ error: 'type must be webhook or schedule' })
      }

      const webhook_token = type === 'webhook'
        ? randomBytes(16).toString('hex')
        : null

      const { data, error } = await db
        .from('agent_triggers')
        .insert({
          agent_id: req.params.agentId,
          project_id: req.project_id,
          type,
          name: name ?? `New ${type} trigger`,
          config: config ?? {},
          webhook_token,
          callback_url: callback_url ?? null,
          message_template: message_template ?? null,
        })
        .select()
        .single()
      if (error) throw error

      if (type === 'schedule' && data) {
        const cron = (config as Record<string, unknown>)?.cron as string | undefined
        if (cron) await registerScheduleJob(data.id, cron)
      }

      return reply.status(201).send({ data })
    }
  )

  // Update trigger
  app.patch<{ Params: { agentId: string; triggerId: string }; Body: Partial<AgentTrigger> }>(
    '/api/v1/agents/:agentId/triggers/:triggerId',
    async (req, reply) => {
      const db = getDb()
      const { name, enabled, config, callback_url, message_template } = req.body
      const update: Record<string, unknown> = { updated_at: new Date().toISOString() }
      if (name !== undefined) update.name = name
      if (enabled !== undefined) update.enabled = enabled
      if (config !== undefined) update.config = config
      if (callback_url !== undefined) update.callback_url = callback_url
      if (message_template !== undefined) update.message_template = message_template

      const { data, error } = await db
        .from('agent_triggers')
        .update(update)
        .eq('id', req.params.triggerId)
        .eq('agent_id', req.params.agentId)
        .eq('project_id', req.project_id)
        .select()
        .single()
      if (error || !data) return reply.status(404).send({ error: 'Trigger not found' })

      if (data.type === 'schedule') {
        await removeScheduleJob(data.id)
        if (data.enabled) {
          const cron = (data.config as Record<string, unknown>)?.cron as string | undefined
          if (cron) await registerScheduleJob(data.id, cron)
        }
      }

      return { data }
    }
  )

  // Delete trigger
  app.delete<{ Params: { agentId: string; triggerId: string } }>(
    '/api/v1/agents/:agentId/triggers/:triggerId',
    async (req, reply) => {
      const db = getDb()

      await removeScheduleJob(req.params.triggerId)

      const { error } = await db
        .from('agent_triggers')
        .delete()
        .eq('id', req.params.triggerId)
        .eq('agent_id', req.params.agentId)
        .eq('project_id', req.project_id)
      if (error) throw error
      return reply.status(204).send()
    }
  )
}
