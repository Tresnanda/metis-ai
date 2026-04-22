// metis-api/src/routes/v1/secrets.route.ts
import { randomBytes, createHash } from 'crypto'
import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'

export async function registerSecretsRoutes(app: FastifyInstance) {
  // GET /api/v1/secrets — list secret names (values never returned)
  app.get('/api/v1/secrets', async (req) => {
    const db = getDb()
    const { data, error } = await db
      .from('project_secrets')
      .select('id, name, created_at')
      .eq('project_id', req.project_id)
      .order('name', { ascending: true })
    if (error) throw error
    return { data: data ?? [] }
  })

  // PUT /api/v1/secrets/:name — upsert a secret value
  app.put<{ Params: { name: string }; Body: { value: string } }>(
    '/api/v1/secrets/:name',
    async (req, reply) => {
      const { name } = req.params
      const { value } = req.body
      if (!value || typeof value !== 'string') {
        return reply.status(400).send({ error: 'value is required' })
      }

      const db = getDb()
      const { data, error } = await db
        .from('project_secrets')
        .upsert(
          { project_id: req.project_id, name, value_encrypted: value },
          { onConflict: 'project_id,name' }
        )
        .select('id, name, created_at')
        .single()
      if (error) throw error
      return { data }
    }
  )

  // DELETE /api/v1/secrets/:name — remove a secret
  app.delete<{ Params: { name: string } }>(
    '/api/v1/secrets/:name',
    async (req, reply) => {
      const { name } = req.params
      const db = getDb()
      const { error } = await db
        .from('project_secrets')
        .delete()
        .eq('project_id', req.project_id)
        .eq('name', name)
      if (error) throw error
      return reply.status(204).send()
    }
  )

  // POST /api/v1/project/api-key/regenerate — regenerate API key for current project
  app.post('/api/v1/project/api-key/regenerate', async (req) => {
    const db = getDb()
    const apiKeyRaw = randomBytes(32).toString('hex')
    const apiKeyHash = createHash('sha256').update(apiKeyRaw).digest('hex')

    const { error } = await db
      .from('projects')
      .update({ api_key_hash: apiKeyHash })
      .eq('id', req.project_id)
    if (error) throw new Error(`Failed to regenerate API key: ${error.message}`)

    return { data: { api_key: apiKeyRaw } }
  })
}
