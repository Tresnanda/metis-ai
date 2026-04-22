import fp from 'fastify-plugin'
import type { FastifyInstance } from 'fastify'
import pino from 'pino'

const logger = pino({ name: 'metis:error' })

export default fp(async (app: FastifyInstance) => {
  app.setErrorHandler((error, req, reply) => {
    logger.error({ url: req.url, method: req.method, err: error.message }, 'Request error')
    const status = error.statusCode ?? 500
    reply.status(status).send({
      error: status >= 500 ? 'Internal server error' : error.message
    })
  })
})
