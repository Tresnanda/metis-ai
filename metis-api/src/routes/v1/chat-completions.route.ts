import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { getDb } from '../../db/client.js'
import { agentRunQueue } from '../../queue/agent-run.queue.js'
import type { AgentRunJob } from '../../types.js'

interface ChatCompletionBody {
  model: string
  messages: Array<{ role: string; content: string }>
  stream?: boolean
  temperature?: number
  metadata?: Record<string, unknown>
}

interface AgentRow {
  id: string
  name: string
  model: string
}

interface RunRow {
  id: string
  status: string
  output: Record<string, unknown> | null
}

async function resolveAgent(model: string, projectId: string): Promise<AgentRow | null> {
  const db = getDb()
  // Try by name first
  const { data: byName } = await db
    .from('agents')
    .select('id, name, model')
    .eq('project_id', projectId)
    .eq('name', model)
    .single()
  if (byName) return byName as AgentRow

  // Try by ID
  const { data: byId } = await db
    .from('agents')
    .select('id, name, model')
    .eq('project_id', projectId)
    .eq('id', model)
    .single()
  return (byId as AgentRow) ?? null
}

async function pollUntilDone(runId: string, maxPolls = 60, intervalMs = 1500): Promise<RunRow | null> {
  const db = getDb()
  for (let i = 0; i < maxPolls; i++) {
    const { data } = await db.from('agent_runs').select('*').eq('id', runId).single()
    if (data && (data.status === 'completed' || data.status === 'failed')) return data as RunRow
    await new Promise(r => setTimeout(r, intervalMs))
  }
  return null
}

function formatResponse(run: RunRow | null, agentName: string, conversationId: string) {
  const output = run?.output as Record<string, unknown> | null
  // Try to get message from output — check 'message' field, fallback to JSON string
  const content = typeof output?.message === 'string'
    ? output.message
    : output ? JSON.stringify(output) : 'No response generated.'
  const failed = run?.status === 'failed'

  return {
    id: `run_${run?.id ?? 'unknown'}`,
    object: 'chat.completion' as const,
    created: Math.floor(Date.now() / 1000),
    model: agentName,
    choices: [{
      index: 0,
      message: { role: 'assistant' as const, content: failed ? 'Agent run failed.' : content },
      finish_reason: failed ? 'stop' : run ? 'stop' : 'length',
    }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
    conversation_id: conversationId,
    // Include full structured output for JSON mode agents
    output: output,
  }
}

export async function registerChatCompletionsRoute(app: FastifyInstance) {
  app.post<{ Body: ChatCompletionBody }>(
    '/api/v1/chat/completions',
    async (req: FastifyRequest, reply: FastifyReply) => {
      const body = req.body as ChatCompletionBody
      if (!body?.model || !body?.messages?.length) {
        return reply.status(400).send({
          error: { message: 'model and messages are required', type: 'invalid_request_error' },
        })
      }

      const projectId = req.project_id

      const agent = await resolveAgent(body.model, projectId)
      if (!agent) {
        return reply.status(404).send({
          error: { message: `Model "${body.model}" not found`, type: 'model_not_found' },
        })
      }

      const lastUserMsg = [...body.messages].reverse().find(m => m.role === 'user')
      if (!lastUserMsg) {
        return reply.status(400).send({
          error: { message: 'No user message found in messages array', type: 'invalid_request_error' },
        })
      }

      // Namespace conversation_id by project+agent to prevent collisions
      const nsPrefix = `${projectId}_${agent.id}_`
      const rawConvId = req.headers['x-conversation-id'] as string | undefined
      const conversationId = rawConvId
        ? (rawConvId.startsWith(nsPrefix) ? rawConvId : `${nsPrefix}${rawConvId}`)
        : `conv_${nsPrefix}${Date.now()}`

      // Params: try X-Params header (JSON), then body.metadata, then empty
      let params: Record<string, unknown> = {}
      const xParams = req.headers['x-params'] as string | undefined
      if (xParams) {
        try { params = JSON.parse(xParams) } catch { /* ignore invalid JSON */ }
      } else if (body.metadata) {
        params = body.metadata
      }

      const db = getDb()
      const { data: run, error: runError } = await db
        .from('agent_runs')
        .insert({
          agent_id: agent.id,
          conversation_id: conversationId,
          status: 'queued',
          input: { message: lastUserMsg.content, params },
        })
        .select('id')
        .single()
      if (runError || !run) {
        return reply.status(500).send({
          error: { message: 'Failed to create run', type: 'server_error' },
        })
      }

      const jobData: AgentRunJob = {
        runId: run.id,
        agentId: agent.id,
        projectId,
        conversationId,
        userMessage: lastUserMsg.content,
        params,
      }
      await agentRunQueue.add('agent-run', jobData)

      if (!body.stream) {
        const completedRun = await pollUntilDone(run.id)
        if (!completedRun) {
          return reply.status(504).send({
            error: { message: 'Run timed out', type: 'timeout_error' },
          })
        }
        return reply.send(formatResponse(completedRun, agent.name, conversationId))
      }

      // Streaming: SSE with heartbeat
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Conversation-Id': conversationId,
      })

      const initialChunk = {
        id: `run_${run.id}`,
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: agent.name,
        choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }],
        conversation_id: conversationId,
      }
      reply.raw.write(`data: ${JSON.stringify(initialChunk)}\n\n`)

      const maxPolls = 60
      let completedRun: RunRow | null = null
      for (let i = 0; i < maxPolls; i++) {
        await new Promise(r => setTimeout(r, 1500))
        const { data } = await db.from('agent_runs').select('*').eq('id', run.id).single()
        if (data && (data.status === 'completed' || data.status === 'failed')) {
          completedRun = data as RunRow
          break
        }
        const heartbeat = {
          id: `run_${run.id}`,
          object: 'chat.completion.chunk',
          created: Math.floor(Date.now() / 1000),
          model: agent.name,
          choices: [{ index: 0, delta: { content: '' }, finish_reason: null }],
        }
        reply.raw.write(`data: ${JSON.stringify(heartbeat)}\n\n`)
      }

      const output = completedRun?.output as Record<string, unknown> | null
      const content = typeof output?.message === 'string'
        ? output.message
        : output ? JSON.stringify(output) : (completedRun ? 'Agent run failed.' : 'Run timed out.')
      const finalChunk = {
        id: `run_${run.id}`,
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: agent.name,
        choices: [{ index: 0, delta: { content }, finish_reason: 'stop' }],
        conversation_id: conversationId,
      }
      reply.raw.write(`data: ${JSON.stringify(finalChunk)}\n\n`)
      reply.raw.write('data: [DONE]\n\n')
      reply.raw.end()
    }
  )
}
