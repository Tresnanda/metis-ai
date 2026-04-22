import { randomBytes } from 'crypto'
import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'

export async function registerInviteRoutes(app: FastifyInstance) {
  // GET /api/v1/invites — list invites for the current project's org
  app.get('/api/v1/invites', async (req) => {
    const db = getDb()
    const { data: project } = await db
      .from('projects')
      .select('org_id')
      .eq('id', req.project_id)
      .single()
    if (!project) return { data: [] }

    const { data, error } = await db
      .from('org_invites')
      .select('*')
      .eq('org_id', project.org_id)
      .order('created_at', { ascending: false })
    if (error) throw error
    return { data: data ?? [] }
  })

  // POST /api/v1/invites — create an invite code
  app.post<{ Body: { max_uses?: number; expires_in_days?: number } }>(
    '/api/v1/invites',
    async (req, reply) => {
      const db = getDb()
      const { data: project } = await db
        .from('projects')
        .select('org_id')
        .eq('id', req.project_id)
        .single()
      if (!project) return reply.status(400).send({ error: 'Project not found' })

      const { max_uses = 1, expires_in_days } = req.body ?? {}
      const code = 'METIS-' + randomBytes(4).toString('hex').toUpperCase()
      const expires_at = expires_in_days
        ? new Date(Date.now() + expires_in_days * 86400000).toISOString()
        : null

      // Resolve who is making this request from org_members
      const { data: members } = await db
        .from('org_members')
        .select('user_id')
        .eq('org_id', project.org_id)
        .limit(1)
      const userId = members?.[0]?.user_id ?? 'unknown'

      const { data, error } = await db
        .from('org_invites')
        .insert({
          org_id: project.org_id,
          code,
          created_by: userId,
          max_uses,
          expires_at,
        })
        .select()
        .single()
      if (error) throw error
      return reply.status(201).send({ data })
    }
  )

  // DELETE /api/v1/invites/:id — remove an invite
  app.delete<{ Params: { id: string } }>(
    '/api/v1/invites/:id',
    async (req, reply) => {
      const db = getDb()
      const { error } = await db.from('org_invites').delete().eq('id', req.params.id)
      if (error) throw error
      return reply.status(204).send()
    }
  )

  // POST /api/v1/me/join — accept an invite code and join the org
  app.post<{ Body: { code: string } }>(
    '/api/v1/me/join',
    async (req, reply) => {
      const db = getDb()
      const userId = req.project_id // For /me routes, project_id = user.id
      const { code } = req.body

      if (!code) return reply.status(400).send({ error: 'Invite code required' })

      const { data: invite } = await db
        .from('org_invites')
        .select('*')
        .eq('code', code.trim().toUpperCase())
        .single()

      if (!invite) return reply.status(404).send({ error: 'Invalid invite code' })
      if (invite.max_uses > 0 && invite.uses >= invite.max_uses) {
        return reply.status(410).send({ error: 'Invite code has been used up' })
      }
      if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
        return reply.status(410).send({ error: 'Invite code has expired' })
      }

      // Check if user is already in this org
      const { data: existing } = await db
        .from('org_members')
        .select('id')
        .eq('user_id', userId)
        .eq('org_id', invite.org_id)
        .single()

      if (existing) {
        return reply.status(409).send({ error: 'You are already a member of this organization' })
      }

      // Add user to org
      const { error: memberErr } = await db
        .from('org_members')
        .insert({ user_id: userId, org_id: invite.org_id })
      if (memberErr) throw memberErr

      // Increment uses
      await db
        .from('org_invites')
        .update({ uses: invite.uses + 1 })
        .eq('id', invite.id)

      // Return org's projects so user can pick one
      const { data: projects } = await db
        .from('projects')
        .select('id, name')
        .eq('org_id', invite.org_id)

      return reply.send({
        data: {
          org_id: invite.org_id,
          projects: projects ?? [],
          message: 'Successfully joined the organization',
        },
      })
    }
  )
}
