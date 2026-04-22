import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import { agentRunQueue } from '../../queue/agent-run.queue.js'
import type { AgentRunJob } from '../../types.js'

interface TriggerBody {
  message: { role: string; content: string }
  params?: Record<string, unknown>
  conversation_id?: string
}

const triggerBodySchema = {
  type: 'object',
  required: ['message'],
  properties: {
    message: {
      type: 'object',
      required: ['role', 'content'],
      properties: {
        role: { type: 'string' },
        content: { type: 'string', minLength: 1 },
      },
    },
    params: { type: 'object' },
    conversation_id: { type: 'string' },
  },
} as const

export async function registerTriggerRouteV1(app: FastifyInstance) {
  app.post<{ Params: { id: string }; Body: TriggerBody }>(
    '/api/v1/agents/:id/trigger',
    { schema: { body: triggerBodySchema } },
    async (req, reply) => {
      const { id: agentId } = req.params
      const { message, params = {}, conversation_id } = req.body
      const projectId = req.project_id

      const db = getDb()
      const { data: agent, error } = await db
        .from('agents')
        .select('id')
        .eq('id', agentId)
        .eq('project_id', projectId)
        .single()
      if (error || !agent) return reply.status(404).send({ error: 'Agent not found' })

      // Namespace conversation_id by project+agent to prevent collisions
      const nsPrefix = `${projectId}_${agentId}_`
      const convId = conversation_id
        ? (conversation_id.startsWith(nsPrefix) ? conversation_id : `${nsPrefix}${conversation_id}`)
        : `conv_${nsPrefix}${Date.now()}`
      const userMessage = typeof message.content === 'string'
        ? message.content
        : JSON.stringify(message.content)

      const { data: run, error: runError } = await db
        .from('agent_runs')
        .insert({ agent_id: agentId, conversation_id: convId, status: 'queued', input: { message: userMessage, params } })
        .select('id')
        .single()
      if (runError || !run) throw runError ?? new Error('Failed to create run')

      const jobData: AgentRunJob = {
        runId: run.id, agentId, projectId,
        conversationId: convId, userMessage, params,
      }
      await agentRunQueue.add('agent-run', jobData)

      return reply.send({ data: { run_id: run.id, conversation_id: convId } })
    }
  )
}
