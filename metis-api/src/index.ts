import 'dotenv/config'
import Fastify from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import { getConfig } from './config.js'
import authPlugin from './plugins/auth.plugin.js'
import errorHandlerPlugin from './plugins/error-handler.plugin.js'
import { registerCompatRoutes } from './routes/compat/index.js'
import { registerV1Routes } from './routes/v1/index.js'
import { registerMcpRoute } from './routes/mcp.route.js'
import { initQueue } from './queue/agent-run.queue.js'
import { initWorker } from './queue/agent-run.worker.js'
import { initScheduleQueue } from './queue/trigger-schedule.queue.js'
import { initScheduleWorker } from './queue/trigger-schedule.worker.js'

const app = Fastify({ logger: { level: 'info' } })

function resolveAllowedOrigins() {
  if (process.env.ALLOWED_ORIGINS) {
    return process.env.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim())
  }

  return [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
  ]
}

// Health check (no auth)
app.get('/health', async () => ({ status: 'ok', version: '1.0.0' }))

// Plugins
await app.register(rateLimit, {
  max: 100,
  timeWindow: '1 minute',
  keyGenerator: (req) => {
    return (req as { project_id?: string }).project_id || req.ip
  },
})
await app.register(cors, {
  origin: resolveAllowedOrigins(),
  credentials: true,
})
await app.register(errorHandlerPlugin)
await app.register(authPlugin)

// Routes
await app.register(registerCompatRoutes)
await app.register(registerV1Routes)
await app.register(registerMcpRoute)

// Initialize queue and worker before starting server
initQueue()
const worker = initWorker()
initScheduleQueue()
const scheduleWorker = initScheduleWorker()

// Graceful shutdown
const shutdown = async () => {
  app.log.info('Shutting down...')
  await worker.close()
  await scheduleWorker.close()
  await app.close()
  process.exit(0)
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

// Start server
const { PORT } = getConfig()
app.listen({ port: PORT, host: '0.0.0.0' }, (err) => {
  if (err) { app.log.error(err); process.exit(1) }
})
