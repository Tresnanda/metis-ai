import { getDb } from '../../db/client.js'
import { embedTexts } from './ingest/embedder.js'
import type { KbChunkResult } from '../../types.js'

export async function searchKb(
  kbId: string,
  query: string,
  topK: number,
  apiKey: string = ''
): Promise<KbChunkResult[]> {
  const db = getDb()

  // Look up the KB to get the embedding model
  const { data: kb } = await db
    .from('knowledge_bases')
    .select('embedding_model')
    .eq('id', kbId)
    .single()

  const model = kb?.embedding_model ?? 'openai/text-embedding-3-small'

  // Embed the query
  const [queryEmbedding] = await embedTexts([query], model, apiKey)

  // Run pgvector cosine search via the database function
  const { data, error } = await db.rpc('search_kb_chunks', {
    p_kb_id: kbId,
    p_embedding: queryEmbedding,
    p_top_k: topK,
  })

  if (error) throw new Error(`KB search failed: ${error.message ?? String(error)}`)
  return (data ?? []) as KbChunkResult[]
}
