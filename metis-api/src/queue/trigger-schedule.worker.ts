import { Worker } from 'bullmq'
import pino from 'pino'
import { getRedisConnection } from './connection.js'
import { getDb } from '../db/client.js'
import { agentRunQueue } from './agent-run.queue.js'
import type { AgentRunJob } from '../types.js'
import type { ScheduleJobData } from './trigger-schedule.queue.js'

const logger = pino({ name: 'metis:schedule-worker' })

export function initScheduleWorker(): Worker<ScheduleJobData> {
  return new Worker<ScheduleJobData>(
    'trigger-schedules',
    async (job) => {
      const { triggerId } = job.data
      const db = getDb()

      const { data: trigger } = await db
        .from('agent_triggers')
        .select('*, agent:agents(id, project_id)')
        .eq('id', triggerId)
        .eq('enabled', true)
        .single()

      if (!trigger) {
        logger.warn({ triggerId }, 'Schedule trigger not found or disabled, skipping')
        return
      }

      const agent = trigger.agent as { id: string; project_id: string }
      const config = trigger.config as { message?: string; params?: Record<string, unknown> }
      const userMessage = config.message ?? 'Scheduled trigger fired.'
      const params = config.params ?? {}
      const conversationId = `${agent.project_id}_${agent.id}_schedule_${triggerId}_${Date.now()}`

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
      if (runError || !run) throw new Error(`Failed to create scheduled run: ${runError?.message}`)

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

      logger.info({ triggerId, runId: run.id }, 'Schedule trigger fired')
    },
    {
      connection: getRedisConnection(),
      concurrency: 3,
    }
  )
}
