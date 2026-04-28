// metis-api/src/plugins/auth.plugin.ts
import fp from 'fastify-plugin'
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { createHash } from 'crypto'
import { createClient } from '@supabase/supabase-js'
import { getDb } from '../db/client.js'
import { getConfig } from '../config.js'

declare module 'fastify' {
  interface FastifyRequest { project_id: string }
}

const SKIP_PATHS = new Set(['/health', '/mcp'])
const SKIP_PREFIXES = ['/api/v1/webhooks/']

// Cache JWT → user for 5 minutes to avoid hammering Supabase auth on every request
const AUTH_CACHE_TTL = 5 * 60 * 1000
const authCache = new Map<string, { userId: string; expiresAt: number }>()

function getCachedUser(token: string): string | null {
  const entry = authCache.get(token)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) { authCache.delete(token); return null }
  return entry.userId
}

function setCachedUser(token: string, userId: string): void {
  // Evict stale entries periodically (keep cache bounded)
  if (authCache.size > 500) {
    const now = Date.now()
    for (const [k, v] of authCache) { if (now > v.expiresAt) authCache.delete(k) }
  }
  authCache.set(token, { userId, expiresAt: Date.now() + AUTH_CACHE_TTL })
}

// Admin client for JWT validation — uses same env vars as getDb()
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
)

export default fp(async (app: FastifyInstance) => {
  app.decorateRequest('project_id', '')
  const config = getConfig()

  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    const urlPath = req.url.split('?')[0]
    if (SKIP_PATHS.has(urlPath)) return
    if (SKIP_PREFIXES.some(p => urlPath.startsWith(p))) return

    const raw = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '')
    if (!raw && config.NODE_ENV !== 'production' && config.DEV_BYPASS_PROJECT_ID) {
      req.project_id = config.DEV_BYPASS_PROJECT_ID
      return
    }
    if (!raw) return reply.status(401).send({ error: 'Missing Authorization header' })

    // JWT path: token starts with "eyJ" (base64url JSON)
    if (raw.startsWith('eyJ')) {
      const projectId = req.headers['x-project-id'] as string | undefined

      // /me/projects is the only JWT route that doesn't need X-Project-Id
      const isMeRoute = req.url.startsWith('/api/v1/me/')

      if (!isMeRoute && !projectId) {
        return reply.status(401).send({ error: 'Missing X-Project-Id header' })
      }

      // Check cache first to avoid Supabase auth call on every request
      let userId = getCachedUser(raw)
      if (!userId) {
        const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(raw)
        if (authError || !user) return reply.status(401).send({ error: 'Invalid token' })
        userId = user.id
        setCachedUser(raw, userId)
      }

      if (isMeRoute) {
        req.project_id = userId
        return
      }

      const db = getDb()
      const { data: membership } = await db
        .from('org_members')
        .select('org_id')
        .eq('user_id', userId)
        .single()

      if (!membership) return reply.status(403).send({ error: 'No organisation membership found' })

      const { data: project } = await db
        .from('projects')
        .select('id')
        .eq('id', projectId)
        .eq('org_id', membership.org_id)
        .single()

      if (!project) return reply.status(403).send({ error: 'Project not found or access denied' })

      req.project_id = project.id
      return
    }

    // API key path: Bearer {project_id}:{api_key}  (existing behaviour)
    const colonIdx = raw.indexOf(':')
    const projectId = colonIdx > -1 ? raw.slice(0, colonIdx) : ''
    const apiKey = colonIdx > -1 ? raw.slice(colonIdx + 1) : raw

    const keyHash = createHash('sha256').update(apiKey).digest('hex')

    const db = getDb()
    let query = db.from('projects').select('id').eq('api_key_hash', keyHash)
    if (projectId) query = query.eq('id', projectId)
    const { data: project } = await query.single()

    if (!project) return reply.status(401).send({ error: 'Invalid API key' })
    req.project_id = project.id
  })
})
