import type { FastifyInstance } from 'fastify'
import { agentRunQueue } from '../../queue/agent-run.queue.js'
import type { AgentResponse } from '../../types.js'

export async function registerPollRoute(app: FastifyInstance) {
  app.get<{ Params: { studioId: string; jobId: string } }>(
    '/latest/studios/:studioId/async_poll/:jobId',
    async (req, reply) => {
      const { jobId } = req.params
      const job = await agentRunQueue.getJob(jobId)
      if (!job || job.data.projectId !== req.project_id) {
        return reply.status(404).send({ error: 'Job not found' })
      }

      const state = await job.getState()

      if (state === 'completed') {
        const result = job.returnvalue as AgentResponse
        return {
          updates: [{
            type: 'chain-success',
            output: { output: { answer: JSON.stringify(result) } }
          }]
        }
      }

      if (state === 'failed') {
        return {
          updates: [{ type: 'chain-error', error: job.failedReason ?? 'Unknown error' }]
        }
      }

      return { updates: [] }
    }
  )
}
