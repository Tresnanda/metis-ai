import { Redis } from 'ioredis'
import { getConfig } from '../config.js'

let _connection: Redis | null = null

export function getRedisConnection(): Redis {
  if (_connection) return _connection
  const { REDIS_HOST, REDIS_PORT } = getConfig()
  _connection = new Redis({ host: REDIS_HOST, port: REDIS_PORT, maxRetriesPerRequest: null })
  return _connection
}
