import { getDb } from '../../db/client.js'
import type { KnowledgeBase } from '../../types.js'

export interface CreateKbInput {
  name: string
  description: string | null
  embedding_model: string
}

export class KbService {
  async createKb(projectId: string, input: CreateKbInput): Promise<KnowledgeBase> {
    const db = getDb()
    const { data, error } = await db
      .from('knowledge_bases')
      .insert({ project_id: projectId, ...input })
      .select()
      .single()
    if (error || !data) throw new Error(`Failed to create KB: ${error?.message ?? 'Unknown error'}`)
    return data as KnowledgeBase
  }

  async listKbs(projectId: string): Promise<KnowledgeBase[]> {
    const db = getDb()
    const { data, error } = await db
      .from('knowledge_bases')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
    if (error) throw new Error(`Failed to list KBs: ${error.message ?? 'Unknown error'}`)
    return (data ?? []) as KnowledgeBase[]
  }

  async getKb(id: string, projectId: string): Promise<KnowledgeBase | null> {
    const db = getDb()
    const { data, error } = await db
      .from('knowledge_bases')
      .select('*')
      .eq('id', id)
      .eq('project_id', projectId)
      .single()
    if (error) return null
    return data as KnowledgeBase
  }

  async deleteKb(id: string, projectId: string): Promise<void> {
    const db = getDb()
    const { error } = await db
      .from('knowledge_bases')
      .delete()
      .eq('id', id)
      .eq('project_id', projectId)
    if (error) throw new Error(`Failed to delete KB: ${error.message}`)
  }

  async getOrCreateMemoryKb(agentId: string, conversationId: string, projectId: string): Promise<string> {
    const db = getDb()
    const name = `conv:${conversationId}:memory`

    const { data: existing } = await db
      .from('knowledge_bases')
      .select('id')
      .eq('project_id', projectId)
      .eq('name', name)
      .single()

    if (existing) return existing.id

    const { data: created, error } = await db
      .from('knowledge_bases')
      .insert({
        project_id: projectId,
        name,
        description: `Conversation memory KB (auto-created for agent ${agentId})`,
        embedding_model: 'openai/text-embedding-3-small',
      })
      .select('id')
      .single()

    if (error || !created) throw new Error(`Failed to create memory KB: ${error?.message ?? 'Unknown error'}`)
    return created.id
  }
}
