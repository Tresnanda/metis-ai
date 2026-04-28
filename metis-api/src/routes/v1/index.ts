import type { FastifyInstance } from 'fastify'
import { registerAgentRoutes } from './agents.route.js'
import { registerToolRoutes } from './tools.route.js'
import { registerRunRoutes } from './runs.route.js'
import { registerKbRoutes } from './kb.route.js'
import { registerConversationRoutes } from './conversations.route.js'
import { registerMeRoutes } from './me.route.js'
import { registerMcpConnectionRoutes } from './mcp-connections.route.js'
import { registerSecretsRoutes } from './secrets.route.js'
import { registerTriggerRouteV1 } from './trigger.route.js'
import { registerChatCompletionsRoute } from './chat-completions.route.js'
import { registerMigrationRoutes } from './migration.route.js'
import { registerInviteRoutes } from './invites.route.js'
import { registerTriggerCrudRoutes } from './triggers.route.js'
import { registerWebhookRoutes } from './webhooks.route.js'
import { registerToolRunRoutes } from './tool-runs.route.js'
import { registerLlmProviderRoutes } from './llm-providers.route.js'

export async function registerV1Routes(app: FastifyInstance) {
  await registerAgentRoutes(app)
  await registerToolRoutes(app)
  await registerRunRoutes(app)
  await registerKbRoutes(app)
  await registerConversationRoutes(app)
  await registerMeRoutes(app)
  await registerMcpConnectionRoutes(app)
  await registerSecretsRoutes(app)
  await registerTriggerRouteV1(app)
  await registerChatCompletionsRoute(app)
  await registerMigrationRoutes(app)
  await registerInviteRoutes(app)
  await registerTriggerCrudRoutes(app)
  await registerWebhookRoutes(app)
  await registerToolRunRoutes(app)
  await registerLlmProviderRoutes(app)
}
