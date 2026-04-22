import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'
import type { AgentRunJob } from '../types.js'

export let agentRunQueue: Queue<AgentRunJob>

export function initQueue(): Queue<AgentRunJob> {
  agentRunQueue = new Queue<AgentRunJob>('agent-runs', {
    connection: getRedisConnection(),
    defaultJobOptions: { attempts: 2, backoff: { type: 'fixed', delay: 3000 } }
  })
  return agentRunQueue
}
