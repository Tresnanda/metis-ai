// metis-api/src/routes/v1/me.route.ts
import { randomBytes, createHash } from 'crypto'
import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import { getConfig } from '../../config.js'

export async function registerMeRoutes(app: FastifyInstance) {
  // GET /api/v1/me/projects — returns projects the authenticated user has access to
  // Requires: Authorization: Bearer <jwt>  (no X-Project-Id needed)
  // The auth plugin validates the JWT and sets req.project_id = user.id for /me routes
  app.get('/api/v1/me/projects', async (req) => {
    // req.project_id is set to user.id by the auth plugin for /me routes
    const userId = req.project_id

    const db = getDb()
    const { data: memberships } = await db
      .from('org_members')
      .select('org_id')
      .eq('user_id', userId)

    if (!memberships?.length) return { data: [] }

    const orgIds = memberships.map(m => m.org_id)
    const { data: projects, error: projError } = await db
      .from('projects')
      .select('id, name, org_id, created_at')
      .in('org_id', orgIds)
      .order('created_at', { ascending: true })

    if (projError) throw projError
    return { data: projects ?? [] }
  })

  // POST /api/v1/me/setup — first-time setup: create org + project, add user as owner
  // Accepts: { org_name: string, project_name: string }
  app.post<{ Body: { org_name?: string; project_name?: string } }>(
    '/api/v1/me/setup',
    async (req, reply) => {
      const { ALLOW_SELF_SIGNUP } = getConfig()
      if (ALLOW_SELF_SIGNUP !== 'true') {
        return reply.status(403).send({ error: 'Self-signup is disabled. Please use an invite code to join an organization.' })
      }

      const userId = req.project_id  // user.id stored here for /me routes
      const orgName = (req.body.org_name ?? '').trim() || 'My Organisation'
      const projectName = (req.body.project_name ?? '').trim() || 'My Project'

      const db = getDb()

      // Create org
      const { data: org, error: orgErr } = await db
        .from('organizations')
        .insert({ name: orgName })
        .select('id')
        .single()
      if (orgErr || !org) {
        return reply.status(500).send({ error: 'Failed to create organisation' })
      }

      // Create project with a random api_key_hash
      const apiKeyRaw = randomBytes(32).toString('hex')
      const apiKeyHash = createHash('sha256').update(apiKeyRaw).digest('hex')
      const { data: project, error: projErr } = await db
        .from('projects')
        .insert({ org_id: org.id, name: projectName, api_key_hash: apiKeyHash })
        .select('id, name, org_id, created_at')
        .single()
      if (projErr || !project) {
        return reply.status(500).send({ error: 'Failed to create project' })
      }

      // Add user as owner
      const { error: memberErr } = await db
        .from('org_members')
        .insert({ org_id: org.id, user_id: userId, role: 'owner' })
      if (memberErr) {
        return reply.status(500).send({ error: 'Failed to add user to organisation' })
      }

      return { data: project }
    }
  )
}
