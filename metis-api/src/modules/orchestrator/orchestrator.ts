import { getDb } from '../../db/client.js'
import { MemoryService } from '../memory/memory.service.js'
import { SecretsService } from '../secrets/secrets.service.js'
import { ToolRunner } from '../tool-runner/tool-runner.js'
import {
  runLLMWithTools,
  interpolate,
  type ToolDefinition,
  type ToolCall,
  type ChatMessage,
} from '../tool-runner/steps/llm.step.js'
import { validateOutput, correctionPrompt } from './output-validator.js'
import { extractUsage } from '../pricing/usage-extractor.js'
import { computeCostUsd, PRICING_MODEL_VERSION } from '../pricing/pricing.js'
import type { AgentResponse, StepContext, KbChunkResult, Tool, TraceEntry, OrchestratorResult } from '../../types.js'

const MAX_SCHEMA_RETRIES = 3

export class Orchestrator {
  private memory = new MemoryService()
  private secrets = new SecretsService()
  private toolRunner = new ToolRunner()

  private async resolveLlmConfig(params: {
    db: ReturnType<typeof getDb>
    projectId: string
    providerId?: string | null
    secrets: Record<string, string>
  }): Promise<{ apiKey: string; baseUrl?: string }> {
    if (params.providerId) {
      const { data: provider, error } = await params.db
        .from('llm_providers')
        .select('id, name, api_key_secret_name, base_url')
        .eq('id', params.providerId)
        .eq('project_id', params.projectId)
        .single()
      if (error || !provider) {
        throw new Error(`Configured LLM provider not found: ${params.providerId}`)
      }

      const apiKey = params.secrets[provider.api_key_secret_name] ?? ''
      if (!apiKey) {
        throw new Error(`Missing project secret "${provider.api_key_secret_name}" for LLM provider "${provider.name}"`)
      }

      return {
        apiKey,
        baseUrl: provider.base_url ?? undefined,
      }
    }

    const apiKey = params.secrets.OPENROUTER_API_KEY ?? ''
    if (!apiKey) {
      throw new Error('No LLM API key provided. Set OPENROUTER_API_KEY or configure an LLM provider.')
    }
    return { apiKey }
  }

  async run(params: {
    agentId: string
    projectId: string
    conversationId: string
    userMessage: string
    params: Record<string, unknown>
  }): Promise<OrchestratorResult> {
    const db = getDb()

    // 1. Load agent config
    const { data: agent, error } = await db
      .from('agents')
      .select('*')
      .eq('id', params.agentId)
      .eq('project_id', params.projectId)
      .single()
    if (error || !agent) throw new Error(`Agent not found: ${params.agentId}`)

    // 2. Ensure conversation exists
    await this.memory.ensureConversation(params.projectId, params.agentId, params.conversationId)

    // 3. Get project secrets (needed for compaction and LLM calls)
    const projectSecrets = await this.secrets.getSecrets(params.projectId)
    const llmConfig = await this.resolveLlmConfig({
      db,
      projectId: params.projectId,
      providerId: agent.provider_id,
      secrets: projectSecrets,
    })

    // 3b. Inject params into system prompt
    const ctx: StepContext = { steps: {}, secrets: {}, params: params.params }
    let systemPrompt = interpolate(agent.instructions, ctx)

    // Auto-append memory and KB awareness
    systemPrompt += '\n\nYou have conversation memory. If a conversation summary or prior context is provided, use it to maintain continuity — remember what the user told you, reference past topics, and never claim to be stateless or unable to remember.'

    const hasKbs = agent.memory_config?.kb_retrieval_enabled && (agent.memory_config.kb_ids?.length ?? 0) > 0
    if (hasKbs) {
      systemPrompt += '\n\nYou also have access to a knowledge base. Relevant information will be provided as context before the user\'s message. Use it to give accurate, informed answers.'
    }

    // 4. Tier 2: compact if needed
    await this.memory.compactIfNeeded(params.conversationId, agent.memory_config, params.agentId, params.projectId, llmConfig.apiKey)

    // 5. Get Tier 1 memory
    const recentMessages = await this.memory.getEpochMessages(params.conversationId)

    // 6. Get Tier 2 summary
    const summary = await this.memory.getSummary(params.conversationId)

    // 7. Get Tier 3 KB hits — always search conversation memory KB,
    //    plus user-attached KBs if kb_retrieval_enabled
    const extraKbIds = (agent.memory_config?.kb_retrieval_enabled && agent.memory_config.kb_ids?.length)
      ? agent.memory_config.kb_ids
      : []
    let kbHits: KbChunkResult[] = []
    try {
      kbHits = await this.memory.retrieveMemoryKbHits(
        params.userMessage,
        params.agentId,
        params.conversationId,
        params.projectId,
        extraKbIds,
        llmConfig.apiKey
      )
    } catch {
      // KB search failure is non-fatal — agent continues without Tier 3
    }

    // 8. Assemble base messages
    const baseMessages = this.memory.assembleMessages(
      systemPrompt,
      recentMessages,
      summary,
      kbHits,
      params.userMessage
    )

    // 9. Store user message
    await this.memory.storeMessage(params.conversationId, 'user', params.userMessage)

    // 10. Build full context with secrets
    const fullCtx: StepContext = { ...ctx, secrets: projectSecrets }

    const trace: TraceEntry[] = []

    // 11. Load agent tools
    const { data: agentToolRows } = await db
      .from('agent_tools')
      .select('auto_execute, default_params, execution_order, tool:tools(*)')
      .eq('agent_id', params.agentId)
      .order('execution_order', { ascending: true })

    const agentTools = (agentToolRows ?? []) as unknown as Array<{
      auto_execute: boolean
      default_params: Record<string, unknown>
      execution_order: number
      tool: Tool
    }>

    // 11b. Auto-append tool awareness to system prompt
    const callableToolList = agentTools.filter(t => !t.auto_execute)
    if (callableToolList.length > 0) {
      const toolSummary = callableToolList.map(t =>
        `- ${t.tool.name}: ${t.tool.description || 'No description'}${t.tool.input_schema?.properties ? ` (params: ${Object.keys(t.tool.input_schema.properties as Record<string, unknown>).join(', ')})` : ''}`
      ).join('\n')
      const toolPrompt = `\n\nYou have the following tools available. Use them when appropriate:\n${toolSummary}`
      // Append to the system message in baseMessages
      if (baseMessages.length > 0 && baseMessages[0].role === 'system') {
        baseMessages[0] = { ...baseMessages[0], content: baseMessages[0].content + toolPrompt }
      }
    }

    // 12. Build mutable messages array for the reasoning loop
    const messages: ChatMessage[] = [...baseMessages]
    const agentDefaults = { model: agent.model, temperature: agent.temperature }

    // 13. Run auto-execute tools first
    const autoTools = agentTools.filter(t => t.auto_execute)
    for (const { tool, default_params } of autoTools) {
      const toolCtx: StepContext = {
        ...fullCtx,
        params: { ...fullCtx.params, ...default_params },
      }
      const toolStart = Date.now()
      const result = await this.toolRunner.runTool(
        tool,
        messages,
        toolCtx,
        agentDefaults
      )
      trace.push({
        step_name: tool.name,
        step_type: tool.steps[0]?.type ?? 'LLM_STEP',
        input: default_params,
        output: result.final_output,
        duration_ms: Date.now() - toolStart,
        timestamp: new Date(toolStart).toISOString(),
      })
      fullCtx.steps[tool.name] = result.final_output
      messages.push({
        role: 'system',
        content: `Tool "${tool.name}" result: ${JSON.stringify(result.final_output)}`,
      })
    }

    // 14. Build tool definitions for function calling (non-auto tools, only when always-ask)
    const callableTools = agentTools.filter(t => !t.auto_execute)
    const toolDefs: ToolDefinition[] = agent.action_behaviour === 'always-ask'
      ? callableTools.map(({ tool }) => ({
          type: 'function' as const,
          function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.input_schema,
          },
        }))
      : []

    // 15. Reasoning loop
    const maxIterations = agent.max_iterations ?? 10
    let iterations = 0
    let schemaRetries = 0

    while (iterations < maxIterations) {
      iterations++

      const llmStart = Date.now()
      const llmResult = await runLLMWithTools(messages, agent.model, agent.temperature, toolDefs, llmConfig.apiKey, {
        base_url: llmConfig.baseUrl,
      })

      const extracted = extractUsage(llmResult.raw, llmResult.model ?? agent.model)
      const costUsd = computeCostUsd(extracted)

      trace.push({
        step_name: 'llm',
        step_type: 'LLM_STEP' as const,
        input: { model: agent.model, message_count: messages.length, tool_count: toolDefs.length },
        output: llmResult.tool_calls
          ? { content_preview: llmResult.content?.slice(0, 200) ?? null, tool_calls: (llmResult.tool_calls as any[]).map(tc => ({ name: tc.function.name, args: tc.function.arguments })) }
          : { content_preview: llmResult.content?.slice(0, 200) ?? null, final: true },
        duration_ms: Date.now() - llmStart,
        timestamp: new Date(llmStart).toISOString(),
        usage: {
          model: extracted.model,
          input_tokens: extracted.input_tokens,
          output_tokens: extracted.output_tokens,
          cached_input_tokens: extracted.cached_input_tokens,
          cost_usd: costUsd,
          pricing_model_version: PRICING_MODEL_VERSION,
        },
      })

      // No tool calls — this is a final answer
      // Also treat tool_calls as absent when toolDefs is empty (never-ask mode)
      if (!llmResult.tool_calls || toolDefs.length === 0) {
        const content = llmResult.content ?? ''

        // Validate against output_schema if set
        if (agent.output_schema && Object.keys(agent.output_schema).length > 0) {
          const validation = validateOutput(content, agent.output_schema)
          if (!validation.valid && schemaRetries < MAX_SCHEMA_RETRIES) {
            schemaRetries++
            messages.push({ role: 'assistant', content })
            messages.push({ role: 'user', content: correctionPrompt(validation.errors) })
            continue
          }
        }

        const parsed = this.parseResponse(content, agent.output_mode ?? 'text')
        // Store the human-readable message in conversation history
        const displayMessage = typeof parsed.message === 'string' ? parsed.message : content
        await this.memory.storeMessage(params.conversationId, 'assistant', displayMessage)
        return { response: parsed, trace }
      }

      // Handle tool calls
      messages.push({
        role: 'assistant',
        content: llmResult.content,
        tool_calls: llmResult.tool_calls,
      })

      for (const toolCall of llmResult.tool_calls as ToolCall[]) {
        const { name, arguments: argsStr } = toolCall.function
        const toolEntry = callableTools.find(t => t.tool.name === name)
        const toolCallStart = Date.now()

        let resultContent: string
        if (!toolEntry) {
          resultContent = JSON.stringify({ error: `Tool "${name}" not found` })
        } else {
          let toolArgs: Record<string, unknown> = {}
          try { toolArgs = JSON.parse(argsStr) } catch { /* use empty args */ }

          const toolCtx: StepContext = {
            ...fullCtx,
            params: { ...fullCtx.params, ...toolEntry.default_params, ...toolArgs },
          }
          const result = await this.toolRunner.runTool(
            toolEntry.tool,
            messages,
            toolCtx,
            agentDefaults
          )
          fullCtx.steps[name] = result.final_output
          resultContent = JSON.stringify(result.final_output)
          trace.push({
            step_name: name,
            step_type: toolEntry.tool.steps[0]?.type ?? 'LLM_STEP',
            input: toolArgs,
            output: result.final_output,
            duration_ms: Date.now() - toolCallStart,
            timestamp: new Date(toolCallStart).toISOString(),
          })
        }

        messages.push({
          role: 'tool',
          tool_call_id: toolCall.id,
          content: resultContent,
        })
      }
    }

    // Max iterations exceeded
    const fallback = 'I reached the maximum number of steps without a final answer.'
    await this.memory.storeMessage(params.conversationId, 'assistant', fallback)
    return { response: this.parseResponse(fallback, agent.output_mode ?? 'text'), trace }
  }

  parseResponse(raw: string, outputMode: 'text' | 'json'): AgentResponse {
    if (outputMode === 'text') {
      return { message: raw.trim() || 'Sorry, something went wrong.' }
    }

    // JSON mode — parse the LLM output as JSON
    const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    try {
      const parsed = JSON.parse(cleaned)
      if (typeof parsed === 'object' && parsed !== null) {
        return parsed as AgentResponse
      }
    } catch { /* fall through */ }
    // Fallback: wrap as message if JSON parsing fails
    return { message: cleaned || 'Sorry, something went wrong.' }
  }
}
