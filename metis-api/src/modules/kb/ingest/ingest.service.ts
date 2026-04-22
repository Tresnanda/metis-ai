import { getDb } from '../../../db/client.js'
import { extractText, type TextSource } from './extractor.js'
import { chunkText } from './chunker.js'
import { embedTexts } from './embedder.js'

export interface IngestResult {
  documentId: string
  chunkCount: number
}

export async function ingestDocument(
  kbId: string,
  source: TextSource,
  title: string | null,
  metadata: Record<string, unknown>,
  embeddingModel: string,
  apiKey: string
): Promise<IngestResult> {
  const db = getDb()

  // 1. Extract raw text from source
  const rawText = await extractText(source)

  // 2. Semantic chunking
  const chunks = await chunkText(rawText, embeddingModel, apiKey)

  // 3. Embed all chunks in one batch
  const embeddings = await embedTexts(chunks, embeddingModel, apiKey)

  // 4. Insert parent document
  const { data: doc, error: docError } = await db
    .from('kb_documents')
    .insert({
      kb_id: kbId,
      title,
      source_type: source.type,
      source_url: source.type === 'url' ? source.url : null,
      raw_text: rawText,
      metadata,
    })
    .select('id')
    .single()

  if (docError || !doc) throw new Error(`Failed to insert document: ${docError?.message}`)

  // 5. Insert chunks with embeddings
  const chunkRows = chunks.map((content, i) => ({
    kb_id: kbId,
    document_id: doc.id,
    content,
    embedding: embeddings[i],
    chunk_index: i,
    metadata: {},
  }))

  const { error: chunkError } = await db.from('kb_chunks').insert(chunkRows)
  if (chunkError) throw new Error(`Failed to insert chunks: ${chunkError.message}`)

  return { documentId: doc.id, chunkCount: chunks.length }
}
