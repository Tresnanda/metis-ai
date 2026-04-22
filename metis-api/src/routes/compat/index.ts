import type { FastifyInstance } from 'fastify'
import { registerTriggerRoute } from './trigger.route.js'
import { registerPollRoute } from './poll.route.js'

export async function registerCompatRoutes(app: FastifyInstance) {
  await registerTriggerRoute(app)
  await registerPollRoute(app)
}
