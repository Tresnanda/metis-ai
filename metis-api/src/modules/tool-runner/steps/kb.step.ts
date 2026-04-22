import { searchKb } from '../../kb/search.service.js'
import type { KbChunkResult } from '../../../types.js'

export interface KbStepConfig {
  kb_id: string
  query: string
  top_k?: number
}

export async function runKbStep(config: KbStepConfig): Promise<{ chunks: KbChunkResult[] }> {
  const topK = config.top_k ?? 5
  const chunks = await searchKb(config.kb_id, config.query, topK)
  return { chunks }
}
