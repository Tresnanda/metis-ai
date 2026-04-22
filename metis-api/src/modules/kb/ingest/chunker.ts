import { embedTexts } from './embedder.js'

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0, normA = 0, normB = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }
  if (normA === 0 || normB === 0) return 0
  return dot / (Math.sqrt(normA) * Math.sqrt(normB))
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(s => s.length > 0)
}

export async function chunkText(
  text: string,
  model: string,
  apiKey: string,
  options: { threshold?: number; minChars?: number; maxChars?: number } = {}
): Promise<string[]> {
  const { threshold = 0.75, minChars = 0, maxChars = 1500 } = options

  const sentences = splitSentences(text)
  if (sentences.length === 0) return []

  const embeddings = await embedTexts(sentences, model, apiKey)

  // Group sentences by similarity breakpoints
  const groups: string[][] = [[sentences[0]]]
  for (let i = 1; i < sentences.length; i++) {
    const sim = cosineSimilarity(embeddings[i - 1], embeddings[i])
    if (sim < threshold) {
      groups.push([sentences[i]])
    } else {
      groups[groups.length - 1].push(sentences[i])
    }
  }

  const rawChunks = groups.map(g => g.join(' '))
  const chunks: string[] = []

  for (const chunk of rawChunks) {
    if (chunk.length < minChars && chunks.length > 0) {
      // Merge tiny chunk into previous
      chunks[chunks.length - 1] += ' ' + chunk
    } else if (chunk.length > maxChars) {
      // Split oversized chunk at sentence boundaries
      const sents = splitSentences(chunk)
      let current = ''
      for (const sent of sents) {
        if (current.length + sent.length + 1 > maxChars && current.length > 0) {
          chunks.push(current.trim())
          current = sent
        } else {
          current += (current ? ' ' : '') + sent
        }
      }
      if (current) chunks.push(current.trim())
    } else {
      chunks.push(chunk)
    }
  }

  return chunks.filter(c => c.length > 0)
}
