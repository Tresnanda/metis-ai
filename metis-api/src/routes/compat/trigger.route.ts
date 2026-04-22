import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import { agentRunQueue } from '../../queue/agent-run.queue.js'
import type { AgentRunJob } from '../../types.js'

interface TriggerBody {
  agent_id: string
  message: { role: string; content: string }
  params?: Record<string, unknown>
  conversation_id?: string
}

export async function registerTriggerRoute(app: FastifyInstance) {
  app.post<{ Body: TriggerBody }>('/latest/agents/trigger', async (req, reply) => {
    const { agent_id, message, params = {}, conversation_id } = req.body
    const projectId = req.project_id

    const db = getDb()
    const { data: agent, error } = await db
      .from('agents')
      .select('id')
      .eq('id', agent_id)
      .eq('project_id', projectId)
      .single()
    if (error || !agent) return reply.status(404).send({ error: 'Agent not found' })

    const convId = conversation_id ?? `${projectId}_anon_${Date.now()}`
    const userMessage = typeof message.content === 'string' ? message.content : JSON.stringify(message.content)

    const { data: run, error: runError } = await db
      .from('agent_runs')
      .insert({ agent_id, conversation_id: convId, status: 'queued', input: { message: userMessage, params } })
      .select('id')
      .single()
    if (runError) throw runError

    const jobData: AgentRunJob = { runId: run.id, agentId: agent_id, projectId, conversationId: convId, userMessage, params }
    const job = await agentRunQueue.add('agent-run', jobData)

    return {
      job_info: { job_id: job.id, studio_id: agent_id },
      conversation_id: convId,
    }
  })
}
