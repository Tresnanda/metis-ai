import type { FastifyInstance, FastifyReply } from 'fastify'
import { getDb } from '../../db/client.js'
import type { LlmProvider } from '../../types.js'

type ProviderType = LlmProvider['provider_type']

const ALLOWED_PROVIDER_TYPES: ProviderType[] = ['openrouter', 'gemini', 'openai']

function trimOrNull(value?: string | null): string | null {
  const next = value?.trim()
  return next ? next : null
}

function validateProviderType(value: string): value is ProviderType {
  return ALLOWED_PROVIDER_TYPES.includes(value as ProviderType)
}

async function clearProjectDefault(projectId: string, exceptId?: string) {
  const db = getDb()
  let query = db
    .from('llm_providers')
    .update({ is_default: false, updated_at: new Date().toISOString() })
    .eq('project_id', projectId)
    .eq('is_default', true)
  if (exceptId) {
    query = query.neq('id', exceptId)
  }
  const { error } = await query
  if (error) throw error
}

export async function registerLlmProviderRoutes(app: FastifyInstance) {
  app.get('/api/v1/llm-providers', async (req) => {
    const db = getDb()
    const { data, error } = await db
      .from('llm_providers')
      .select('*')
      .eq('project_id', req.project_id)
      .order('created_at', { ascending: false })
    if (error) throw error
    return { data: data ?? [] }
  })

  app.post<{ Body: Partial<LlmProvider> }>('/api/v1/llm-providers', async (req, reply: FastifyReply) => {
    const providerType = String(req.body.provider_type ?? '').trim()
    const name = String(req.body.name ?? '').trim()
    const apiKeySecretName = String(req.body.api_key_secret_name ?? '').trim()

    if (!name) return reply.status(400).send({ error: 'name is required' })
    if (!apiKeySecretName) return reply.status(400).send({ error: 'api_key_secret_name is required' })
    if (!validateProviderType(providerType)) {
      return reply.status(400).send({ error: `provider_type must be one of: ${ALLOWED_PROVIDER_TYPES.join(', ')}` })
    }

    if (req.body.is_default) {
      await clearProjectDefault(req.project_id)
    }

    const db = getDb()
    const { data, error } = await db
      .from('llm_providers')
      .insert({
        project_id: req.project_id,
        name,
        provider_type: providerType,
        api_key_secret_name: apiKeySecretName,
        base_url: trimOrNull(req.body.base_url),
        is_default: req.body.is_default ?? false,
      })
      .select()
      .single()
    if (error) throw error
    return reply.status(201).send({ data })
  })

  app.patch<{ Params: { id: string }; Body: Partial<LlmProvider> }>(
    '/api/v1/llm-providers/:id',
    async (req, reply: FastifyReply) => {
      const update: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      }

      if (req.body.name !== undefined) {
        const name = String(req.body.name).trim()
        if (!name) return reply.status(400).send({ error: 'name cannot be empty' })
        update.name = name
      }

      if (req.body.provider_type !== undefined) {
        const providerType = String(req.body.provider_type).trim()
        if (!validateProviderType(providerType)) {
          return reply.status(400).send({ error: `provider_type must be one of: ${ALLOWED_PROVIDER_TYPES.join(', ')}` })
        }
        update.provider_type = providerType
      }

      if (req.body.api_key_secret_name !== undefined) {
        const apiKeySecretName = String(req.body.api_key_secret_name).trim()
        if (!apiKeySecretName) return reply.status(400).send({ error: 'api_key_secret_name cannot be empty' })
        update.api_key_secret_name = apiKeySecretName
      }

      if (req.body.base_url !== undefined) {
        update.base_url = trimOrNull(req.body.base_url)
      }

      if (req.body.is_default !== undefined) {
        update.is_default = req.body.is_default
      }

      if (req.body.is_default === true) {
        await clearProjectDefault(req.project_id, req.params.id)
      }

      const db = getDb()
      const { data, error } = await db
        .from('llm_providers')
        .update(update)
        .eq('id', req.params.id)
        .eq('project_id', req.project_id)
        .select()
        .single()
      if (error || !data) return reply.status(404).send({ error: 'LLM provider not found' })
      return { data }
    },
  )

  app.delete<{ Params: { id: string } }>('/api/v1/llm-providers/:id', async (req, reply: FastifyReply) => {
    const db = getDb()
    const { error } = await db
      .from('llm_providers')
      .delete()
      .eq('id', req.params.id)
      .eq('project_id', req.project_id)
    if (error) throw error
    return reply.status(204).send()
  })
}
