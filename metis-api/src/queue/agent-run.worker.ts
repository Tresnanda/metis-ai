import { Worker } from 'bullmq'
import pino from 'pino'
import { getRedisConnection } from './connection.js'
import { getDb } from '../db/client.js'
import { Orchestrator } from '../modules/orchestrator/orchestrator.js'
import { aggregateTraceUsage } from '../modules/pricing/aggregate-usage.js'
import type { AgentRunJob } from '../types.js'

const logger = pino({ name: 'metis:worker' })
const orchestrator = new Orchestrator()

async function deliverCallback(triggerId: string, runId: string, agentId: string, status: string, output: unknown, startTime: number): Promise<void> {
  const db = getDb()
  try {
    const { data: trigger } = await db
      .from('agent_triggers')
      .select('id, name, type, callback_url')
      .eq('id', triggerId)
      .single()

    if (!trigger?.callback_url) return

    const callbackPayload = {
      trigger_id: trigger.id,
      trigger_name: trigger.name,
      trigger_type: trigger.type,
      run_id: runId,
      agent_id: agentId,
      status,
      output,
      duration_ms: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    }

    const delays = [5000, 30000, 300000]
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const cbRes = await fetch(trigger.callback_url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(callbackPayload),
        })
        if (cbRes.ok) return
        if (attempt < 2) await new Promise(r => setTimeout(r, delays[attempt]))
      } catch {
        if (attempt < 2) await new Promise(r => setTimeout(r, delays[attempt]))
      }
    }
    logger.warn({ runId, triggerId }, 'Trigger callback failed after 3 attempts')
  } catch (callbackErr) {
    logger.error({ runId, err: callbackErr }, 'Trigger callback error')
  }
}

export function initWorker(): Worker<AgentRunJob> {
  return new Worker<AgentRunJob>(
    'agent-runs',
    async (job) => {
      const { runId, agentId, projectId, conversationId, userMessage, params, triggerId } = job.data
      const db = getDb()
      const startTime = Date.now()

      logger.info({ runId, agentId }, 'Processing agent run')

      await db.from('agent_runs').update({ status: 'running' }).eq('id', runId)

      try {
        const result = await orchestrator.run({ agentId, projectId, conversationId, userMessage, params })

        const usage = aggregateTraceUsage(result.trace)

        await db.from('agent_runs').update({
          status: 'completed',
          output: result.response,
          trace: result.trace,
          completed_at: new Date().toISOString(),
          input_tokens: usage.input_tokens,
          output_tokens: usage.output_tokens,
          cached_input_tokens: usage.cached_input_tokens,
          cost_usd: usage.cost_usd,
          pricing_model_version: usage.pricing_model_version,
        }).eq('id', runId)

        logger.info({ runId, type: result.response.type }, 'Agent run completed')

        if (triggerId) {
          await deliverCallback(triggerId, runId, agentId, 'completed', result.response, startTime)
        }

        return result.response

      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        const stack = err instanceof Error ? err.stack : undefined
        const failOutput = { type: 0, message: `Run failed: ${message}` }
        await db.from('agent_runs').update({
          status: 'failed',
          output: failOutput,
          trace: [{ step_name: 'error', step_type: 'LLM_STEP', input: null, output: { error: message, stack }, duration_ms: 0, timestamp: new Date().toISOString() }],
          completed_at: new Date().toISOString(),
        }).eq('id', runId)

        logger.error({ runId, err: message }, 'Agent run failed')

        if (triggerId) {
          await deliverCallback(triggerId, runId, agentId, 'failed', failOutput, startTime)
        }

        throw err
      }
    },
    {
      connection: getRedisConnection(),
      concurrency: 5,
    }
  )
}
