export async function embedTexts(texts: string[], model: string, apiKey: string): Promise<number[][]> {
  const res = await fetch('https://openrouter.ai/api/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ model, input: texts }),
  })

  if (!res.ok) {
    const text = await res.text()
    throw new Error(`Embeddings API error ${res.status}: ${text}`)
  }

  const data = await res.json() as { data: Array<{ embedding: number[] }> }
  return data.data.map(d => d.embedding)
}
