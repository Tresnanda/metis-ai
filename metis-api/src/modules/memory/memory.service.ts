import { getDb } from '../../db/client.js'
import type { Message, MemoryConfig, KbChunkResult } from '../../types.js'
import { KbService } from '../kb/kb.service.js'
import { embedTexts } from '../kb/ingest/embedder.js'
import { searchKb } from '../kb/search.service.js'

export class MemoryService {
  async ensureConversation(projectId: string, agentId: string, conversationId: string): Promise<void> {
    const db = getDb()
    const { error } = await db.from('conversations').upsert(
      {
        project_id: projectId,
        agent_id: agentId,
        conversation_id: conversationId,
        last_active_at: new Date().toISOString(),
      },
      { onConflict: 'conversation_id' }
    )
    if (error) throw new Error(`Failed to upsert conversation: ${error.message}`)
  }

  async storeMessage(
    conversationId: string,
    role: Message['role'],
    content: string,
    metadata: Record<string, unknown> = {}
  ): Promise<Message> {
    const db = getDb()
    const { data, error } = await db
      .from('messages')
      .insert({ conversation_id: conversationId, role, content, metadata })
      .select()
      .single()
    if (error) throw new Error(`Failed to store message: ${error.message}`)
    return data
  }

  assembleMessages(
    systemPrompt: string,
    recentMessages: Message[],
    summary: string | null,
    kbHits: KbChunkResult[],
    newUserMessage: string
  ): Array<{ role: string; content: string }> {
    const messages: Array<{ role: string; content: string }> = [
      { role: 'system', content: systemPrompt },
    ]

    if (kbHits.length > 0) {
      const kbContext = kbHits.map(h => h.content).join('\n\n---\n\n')
      messages.push({ role: 'system', content: `The following information was retrieved from your knowledge base. Use it to answer the user's question when relevant. If the information doesn't help, you can ignore it.\n\n${kbContext}` })
    }

    if (summary) {
      messages.push({ role: 'system', content: `The following is a summary of your earlier conversation with this user. Use it to maintain continuity — reference past topics, remember what the user told you, and avoid repeating yourself.\n\nConversation summary:\n${summary}` })
    }

    messages.push(...recentMessages.map(m => ({ role: m.role, content: m.content })))
    messages.push({ role: 'user', content: newUserMessage })

    return messages
  }

  async getSummary(conversationId: string): Promise<string | null> {
    const db = getDb()
    const { data } = await db
      .from('conversation_summaries')
      .select('summary')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()
    return data?.summary ?? null
  }

  async getEpochMessages(conversationId: string): Promise<Message[]> {
    const db = getDb()

    // Get latest compaction point
    const { data: latestSummary } = await db
      .from('conversation_summaries')
      .select('covers_up_to_message_id')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    if (!latestSummary?.covers_up_to_message_id) {
      // No prior compaction — return all messages
      const { data, error } = await db
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
      if (error) throw new Error(`Failed to get epoch messages: ${error.message}`)
      return (data ?? []) as Message[]
    }

    // Get the cutoff message's timestamp
    const { data: cutoffMsg } = await db
      .from('messages')
      .select('id, created_at')
      .eq('id', latestSummary.covers_up_to_message_id)
      .single()

    if (!cutoffMsg) {
      // Cutoff message not found — fall back to all messages
      const { data, error } = await db
        .from('messages')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
      if (error) throw new Error(`Failed to get epoch messages: ${error.message}`)
      return (data ?? []) as Message[]
    }

    // Return only messages after the cutoff timestamp
    const { data, error } = await db
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .gt('created_at', cutoffMsg.created_at)
      .order('created_at', { ascending: true })
    if (error) throw new Error(`Failed to get epoch messages: ${error.message}`)
    return (data ?? []) as Message[]
  }

  async compactIfNeeded(
    conversationId: string,
    config: MemoryConfig,
    agentId: string,
    projectId: string,
    apiKey: string
  ): Promise<void> {
    const db = getDb()

    // Step 1: Get latest compaction summary
    const { data: latestSummary } = await db
      .from('conversation_summaries')
      .select('summary, covers_up_to_message_id')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single()

    // Step 2: Get epoch messages and check threshold
    const epochMessages = await this.getEpochMessages(conversationId)
    if (epochMessages.length < config.compaction_threshold) return

    // Step 4: Build prompt
    const formattedEpoch = epochMessages.map(m => `${m.role}: ${m.content}`).join('\n')

    let prompt: string
    if (latestSummary?.summary) {
      prompt = `Conversation so far:\n${latestSummary.summary}\n\nNew messages:\n${formattedEpoch}\n\nWrite an updated summary capturing all key information, decisions, and personal details.`
    } else {
      prompt = `Summarize this conversation, capturing key information, decisions, personal details, and important context:\n\n${formattedEpoch}`
    }

    // Step 5: Call LLM
    const summaryText = await this._callSummarizationLlm(prompt, config.summary_model, apiKey)

    // Step 6: Extract facts and archive to conversation memory KB (Tier 3, best-effort)
    try {
      await this.archiveOldTurns(epochMessages, agentId, conversationId, projectId, apiKey, config.summary_model)
    } catch {
      // archive is best-effort; compaction continues regardless
    }

    // Step 7: Insert new summary row
    const lastMessage = epochMessages[epochMessages.length - 1]
    const { error: insertError } = await db.from('conversation_summaries').insert({
      conversation_id: conversationId,
      summary: summaryText,
      covers_up_to_message_id: lastMessage.id,
    })
    if (insertError) throw new Error(`Failed to insert compaction summary: ${insertError.message}`)
  }

  async archiveOldTurns(
    messages: Message[],
    agentId: string,
    conversationId: string,
    projectId: string,
    apiKey: string,
    summaryModel: string = 'anthropic/claude-haiku-4-5'
  ): Promise<void> {
    if (messages.length === 0) return
    const db = getDb()
    const kbService = new KbService()
    const memoryKbId = await kbService.getOrCreateMemoryKb(agentId, conversationId, projectId)

    // Step 1: Extract structured facts via LLM instead of archiving raw messages
    const formatted = messages.map(m => `${m.role}: ${m.content}`).join('\n')
    const extractionPrompt = `Extract key facts, preferences, and important details from this conversation into a list. Each fact should be a short, self-contained statement that would be useful to recall later.

Focus on:
- User's personal info (name, location, birthday, preferences)
- Decisions made, agreements reached
- Specific numbers, dates, prices mentioned
- User's interests, likes, dislikes
- Any commitments or promises
- Important context about the relationship

Return ONLY a JSON array of strings. Each string is one fact. Example:
["User's name is Michael", "User lives in Jakarta", "User's birthday is March 15"]

If no meaningful facts are found, return an empty array: []

Conversation:
${formatted}`

    let facts: string[] = []
    try {
      const response = await this._callSummarizationLlm(extractionPrompt, summaryModel, apiKey)
      const cleaned = response.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
      const parsed = JSON.parse(cleaned)
      if (Array.isArray(parsed)) {
        facts = parsed.filter(f => typeof f === 'string' && f.length > 0)
      }
    } catch {
      // If fact extraction fails, fall back to archiving user messages only
      facts = messages
        .filter(m => m.role === 'user')
        .map(m => m.content)
    }

    if (facts.length === 0) return

    // Step 2: Embed the extracted facts
    const embeddings = await embedTexts(facts, 'openai/text-embedding-3-small', apiKey)

    // Step 3: Insert facts as KB documents + chunks
    const { data: docs, error: docError } = await db
      .from('kb_documents')
      .insert(
        facts.map((fact, i) => ({
          kb_id: memoryKbId,
          title: `fact:${i}`,
          source_type: 'text',
          raw_text: fact,
          metadata: { type: 'extracted_fact', epoch_messages: messages.length },
        }))
      )
      .select('id')
    if (docError) throw new Error(`Failed to archive facts: ${docError.message}`)
    if (!docs || docs.length !== facts.length) return

    const { error: chunkError } = await db.from('kb_chunks').insert(
      docs.map((doc, i) => ({
        kb_id: memoryKbId,
        document_id: doc.id,
        content: facts[i],
        embedding: embeddings[i],
        chunk_index: 0,
        metadata: { type: 'extracted_fact' },
      }))
    )
    if (chunkError) throw new Error(`Failed to archive fact chunks: ${chunkError.message}`)
  }

  async retrieveMemoryKbHits(
    query: string,
    agentId: string,
    conversationId: string,
    projectId: string,
    extraKbIds: string[] = [],
    apiKey: string = ''
  ): Promise<KbChunkResult[]> {
    const kbService = new KbService()
    const memoryKbId = await kbService.getOrCreateMemoryKb(agentId, conversationId, projectId)
    const allKbIds = [...new Set([memoryKbId, ...extraKbIds])]
    const results = await Promise.all(
      allKbIds.map(kbId => searchKb(kbId, query, 3, apiKey))
    )
    return results.flat()
  }

  private async _callSummarizationLlm(prompt: string, model: string, apiKey: string): Promise<string> {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    if (!res.ok) throw new Error(`Summarization LLM call failed: ${res.status}`)
    const data = await res.json() as { choices: Array<{ message: { content: string } }> }
    return data.choices[0]?.message?.content ?? ''
  }
}
