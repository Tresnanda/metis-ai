import { Queue } from 'bullmq'
import { getRedisConnection } from './connection.js'

export interface ScheduleJobData {
  triggerId: string
}

export let scheduleQueue: Queue<ScheduleJobData>

export function initScheduleQueue(): Queue<ScheduleJobData> {
  scheduleQueue = new Queue<ScheduleJobData>('trigger-schedules', {
    connection: getRedisConnection(),
  })
  return scheduleQueue
}
