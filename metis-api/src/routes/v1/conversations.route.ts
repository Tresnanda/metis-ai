// metis-api/src/routes/v1/conversations.route.ts
import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'

export async function registerConversationRoutes(app: FastifyInstance) {
  // GET /api/v1/conversations?agent_id=&limit=
  app.get<{ Querystring: { agent_id?: string; limit?: string } }>(
    '/api/v1/conversations',
    async (req) => {
      const db = getDb()
      const limitRaw = parseInt(String(req.query.limit ?? '50'), 10)
      const limit = Math.min(isNaN(limitRaw) ? 50 : limitRaw, 200)
      let query = db
        .from('conversations')
        .select('id, agent_id, conversation_id, created_at, last_active_at')
        .eq('project_id', req.project_id)
        .order('last_active_at', { ascending: false })
        .limit(limit)
      if (req.query.agent_id) query = query.eq('agent_id', req.query.agent_id)
      const { data, error } = await query
      if (error) throw error
      return { data: data ?? [] }
    }
  )

  // GET /api/v1/conversations/messages?conversation_id=xxx
  // Using query param instead of path param because conversation_ids can be very long
  app.get<{ Querystring: { conversation_id: string } }>(
    '/api/v1/conversations/messages',
    async (req, reply) => {
      const convId = req.query.conversation_id
      if (!convId) return reply.status(400).send({ error: 'conversation_id query param required' })

      const db = getDb()
      // Verify conversation belongs to project
      const { data: conv } = await db
        .from('conversations')
        .select('id')
        .eq('conversation_id', convId)
        .eq('project_id', req.project_id)
        .single()
      if (!conv) return reply.status(404).send({ error: 'Conversation not found' })

      const { data, error } = await db
        .from('messages')
        .select('id, role, content, created_at')
        .eq('conversation_id', convId)
        .order('created_at', { ascending: true })
      if (error) throw error
      return { data: data ?? [] }
    }
  )

  // Keep old path-param route for backward compat (short IDs)
  app.get<{ Params: { id: string } }>(
    '/api/v1/conversations/:id/messages',
    async (req, reply) => {
      const db = getDb()
      const { data: conv } = await db
        .from('conversations')
        .select('id')
        .eq('conversation_id', req.params.id)
        .eq('project_id', req.project_id)
        .single()
      if (!conv) return reply.status(404).send({ error: 'Conversation not found' })

      const { data, error } = await db
        .from('messages')
        .select('id, role, content, created_at')
        .eq('conversation_id', req.params.id)
        .order('created_at', { ascending: true })
      if (error) throw error
      return { data: data ?? [] }
    }
  )

  // DELETE /api/v1/conversations?conversation_id=xxx
  app.delete<{ Querystring: { conversation_id?: string } }>(
    '/api/v1/conversations',
    async (req, reply) => {
      const convId = req.query.conversation_id
      if (!convId) return reply.status(400).send({ error: 'conversation_id query param required' })

      const db = getDb()

      // Verify conversation belongs to this project
      const { data: conv, error: convLookupErr } = await db
        .from('conversations')
        .select('id, conversation_id')
        .eq('conversation_id', convId)
        .eq('project_id', req.project_id)
        .single()
      if (convLookupErr && convLookupErr.code !== 'PGRST116') throw convLookupErr
      if (!conv) return reply.status(404).send({ error: 'Conversation not found' })

      // Delete the memory KB if it exists (cascades to kb_documents + kb_chunks)
      const memoryKbName = `conv:${convId}:memory`
      const { data: memKb, error: memKbLookupErr } = await db
        .from('knowledge_bases')
        .select('id')
        .eq('name', memoryKbName)
        .eq('project_id', req.project_id)
        .single()
      if (memKbLookupErr && memKbLookupErr.code !== 'PGRST116') throw memKbLookupErr
      if (memKb) {
        const { error: kbErr } = await db
          .from('knowledge_bases')
          .delete()
          .eq('id', memKb.id)
          .eq('project_id', req.project_id)
        if (kbErr) throw kbErr
      }

      // Delete conversation row (cascades to messages + conversation_summaries)
      const { error: convErr } = await db
        .from('conversations')
        .delete()
        .eq('conversation_id', convId)
        .eq('project_id', req.project_id)
      if (convErr) throw convErr

      return reply.status(204).send()
    }
  )
}
