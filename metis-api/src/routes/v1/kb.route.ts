import type { FastifyInstance } from 'fastify'
import multipart from '@fastify/multipart'
import { KbService } from '../../modules/kb/kb.service.js'
import { ingestDocument } from '../../modules/kb/ingest/ingest.service.js'
import { extractText } from '../../modules/kb/ingest/extractor.js'
import { searchKb } from '../../modules/kb/search.service.js'
import { SecretsService } from '../../modules/secrets/secrets.service.js'
import { getDb } from '../../db/client.js'

const kbService = new KbService()
const secretsService = new SecretsService()

export async function registerKbRoutes(app: FastifyInstance) {

  // List KBs
  app.get('/api/v1/kb', async (req) => {
    const kbs = await kbService.listKbs(req.project_id)
    return { data: kbs }
  })

  // Create KB
  app.post<{ Body: { name: string; description?: string; embedding_model?: string } }>(
    '/api/v1/kb',
    async (req, reply) => {
      const kb = await kbService.createKb(req.project_id, {
        name: req.body.name,
        description: req.body.description ?? null,
        embedding_model: req.body.embedding_model ?? 'openai/text-embedding-3-small',
      })
      return reply.status(201).send({ data: kb })
    }
  )

  // Get KB
  app.get<{ Params: { id: string } }>('/api/v1/kb/:id', async (req, reply) => {
    const kb = await kbService.getKb(req.params.id, req.project_id)
    if (!kb) return reply.status(404).send({ error: 'KB not found' })
    return { data: kb }
  })

  // Delete KB
  app.delete<{ Params: { id: string } }>('/api/v1/kb/:id', async (req, reply) => {
    const kb = await kbService.getKb(req.params.id, req.project_id)
    if (!kb) return reply.status(404).send({ error: 'KB not found' })
    await kbService.deleteKb(req.params.id, req.project_id)
    return reply.status(204).send()
  })

  // Ingest document
  app.post<{
    Params: { id: string }
    Body: {
      type: 'text' | 'url'
      content?: string
      url?: string
      title?: string
      metadata?: Record<string, unknown>
    }
  }>('/api/v1/kb/:id/ingest', async (req, reply) => {
    const kb = await kbService.getKb(req.params.id, req.project_id)
    if (!kb) return reply.status(404).send({ error: 'KB not found' })

    const { type, content, url, title, metadata } = req.body

    type Source =
      | { type: 'text'; content: string }
      | { type: 'url'; url: string }

    let source: Source
    if (type === 'text' && content) {
      source = { type: 'text', content }
    } else if (type === 'url' && url) {
      source = { type: 'url', url }
    } else {
      return reply.status(400).send({ error: 'Invalid source: provide content for text or url for url type' })
    }

    const secrets = await secretsService.getSecrets(req.project_id)
    const apiKey = secrets.OPENROUTER_API_KEY ?? ''

    const result = await ingestDocument(
      req.params.id,
      source,
      title ?? null,
      metadata ?? {},
      kb.embedding_model,
      apiKey
    )
    return reply.status(201).send({ data: result })
  })

  // Ingest file (multipart) — scoped plugin so multipart doesn't affect other routes
  await app.register(async function fileUploadScope(scoped) {
    await scoped.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } })

    scoped.post<{ Params: { id: string } }>(
      '/api/v1/kb/:id/ingest-file',
    async (req, reply) => {
      const kb = await kbService.getKb(req.params.id, req.project_id)
      if (!kb) return reply.status(404).send({ error: 'KB not found' })

      const data = await req.file()
      if (!data) return reply.status(400).send({ error: 'No file uploaded' })

      const buffer = await data.toBuffer()
      const filename = data.filename ?? 'upload'
      const ext = filename.split('.').pop()?.toLowerCase() ?? ''

      let rawText: string
      if (ext === 'pdf') {
        rawText = await extractText({ type: 'pdf', buffer })
      } else {
        rawText = buffer.toString('utf-8')
      }

      const titleField = data.fields?.title
      const title = titleField
        ? String((titleField as { value?: unknown }).value ?? filename)
        : filename

      const secrets = await secretsService.getSecrets(req.project_id)
      const apiKey = secrets.OPENROUTER_API_KEY ?? ''

      const result = await ingestDocument(
        req.params.id,
        { type: 'text', content: rawText },
        title,
        {},
        kb.embedding_model,
        apiKey
      )
      return reply.status(201).send({ data: result })
    }
    )
  })

  // List documents
  app.get<{ Params: { id: string } }>('/api/v1/kb/:id/documents', async (req, reply) => {
    const kb = await kbService.getKb(req.params.id, req.project_id)
    if (!kb) return reply.status(404).send({ error: 'KB not found' })
    const db = getDb()
    const { data, error } = await db
      .from('kb_documents')
      .select('id, title, source_type, source_url, metadata, created_at')
      .eq('kb_id', req.params.id)
      .order('created_at', { ascending: false })
    if (error) throw error
    return { data: data ?? [] }
  })

  // Get document detail (includes raw_text)
  app.get<{ Params: { id: string; docId: string } }>(
    '/api/v1/kb/:id/documents/:docId',
    async (req, reply) => {
      const kb = await kbService.getKb(req.params.id, req.project_id)
      if (!kb) return reply.status(404).send({ error: 'KB not found' })
      const db = getDb()
      const { data, error } = await db
        .from('kb_documents')
        .select('id, title, source_type, source_url, raw_text, metadata, created_at')
        .eq('id', req.params.docId)
        .eq('kb_id', req.params.id)
        .single()
      if (error || !data) return reply.status(404).send({ error: 'Document not found' })
      return { data }
    }
  )

  // Delete document
  app.delete<{ Params: { id: string; docId: string } }>(
    '/api/v1/kb/:id/documents/:docId',
    async (req, reply) => {
      const kb = await kbService.getKb(req.params.id, req.project_id)
      if (!kb) return reply.status(404).send({ error: 'KB not found' })
      const db = getDb()
      const { error } = await db
        .from('kb_documents')
        .delete()
        .eq('id', req.params.docId)
        .eq('kb_id', req.params.id)
      if (error) throw error
      return reply.status(204).send()
    }
  )

  // Search KB
  app.post<{
    Params: { id: string }
    Body: { query: string; top_k?: number }
  }>('/api/v1/kb/:id/search', async (req, reply) => {
    const kb = await kbService.getKb(req.params.id, req.project_id)
    if (!kb) return reply.status(404).send({ error: 'KB not found' })
    const topK = Math.min(req.body.top_k ?? 5, 50)
    const chunks = await searchKb(req.params.id, req.body.query, topK)
    return { data: chunks }
  })
}
