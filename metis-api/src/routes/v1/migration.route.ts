import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'

const RAI_MODEL_MAP: Record<string, string> = {
  'relevance-performance-optimized': 'anthropic/claude-sonnet-4-6',
  'google-gemini-3-pro-preview': 'google/gemini-2.5-pro',
  'openai/gpt-4o': 'openai/gpt-4.1',
  'openai/gpt-4o-mini': 'openai/gpt-4.1-mini',
}

export async function registerMigrationRoutes(app: FastifyInstance) {
  // GET /api/v1/migration/export/:agentId — export agent as .metis JSON
  app.get<{ Params: { agentId: string } }>('/api/v1/migration/export/:agentId', async (req, reply) => {
    const db = getDb()
    const projectId = req.project_id

    const { data: agent, error } = await db
      .from('agents')
      .select('*')
      .eq('id', req.params.agentId)
      .eq('project_id', projectId)
      .single()
    if (error || !agent) return reply.status(404).send({ error: 'Agent not found' })

    const { data: agentTools } = await db
      .from('agent_tools')
      .select('auto_execute, default_params, execution_order, tool:tools(*)')
      .eq('agent_id', agent.id)
      .order('execution_order', { ascending: true })

    const kbIds: string[] = (agent.memory_config as { kb_ids?: string[] })?.kb_ids ?? []
    let kbRefs: Array<{ id: string; name: string }> = []
    if (kbIds.length > 0) {
      const { data: kbs } = await db
        .from('knowledge_bases')
        .select('id, name')
        .in('id', kbIds)
      kbRefs = (kbs ?? []) as Array<{ id: string; name: string }>
    }

    const memoryConfig = agent.memory_config as Record<string, unknown> ?? {}
    const metisFile = {
      metis_version: '1.0',
      exported_at: new Date().toISOString(),
      agent: {
        name: agent.name,
        instructions: agent.instructions,
        params_schema: agent.params_schema,
        model: agent.model,
        temperature: agent.temperature,
        max_iterations: agent.max_iterations,
        action_behaviour: agent.action_behaviour,
        output_schema: agent.output_schema,
        memory_config: {
          compaction_threshold: (memoryConfig.compaction_threshold as number) ?? 50,
          recent_window: (memoryConfig.recent_window as number) ?? 20,
          summary_model: (memoryConfig.summary_model as string) ?? 'anthropic/claude-haiku-4-5',
          kb_retrieval_enabled: (memoryConfig.kb_retrieval_enabled as boolean) ?? false,
        },
      },
      tools: ((agentTools ?? []) as unknown as Array<{
        auto_execute: boolean
        default_params: Record<string, unknown>
        execution_order: number
        tool: {
          name: string
          description: string
          input_schema: Record<string, unknown>
          output_schema: Record<string, unknown>
          steps: unknown[]
        }
      }>).map((at) => ({
        name: at.tool.name,
        description: at.tool.description,
        input_schema: at.tool.input_schema,
        output_schema: at.tool.output_schema,
        steps: at.tool.steps,
        auto_execute: at.auto_execute,
        default_params: at.default_params,
        execution_order: at.execution_order,
      })),
      knowledge_bases: kbRefs,
    }

    return reply.send({ data: metisFile })
  })

  // POST /api/v1/migration/import — import .metis or .rai JSON
  app.post('/api/v1/migration/import', async (req, reply) => {
    const db = getDb()
    const projectId = req.project_id
    const body = req.body as Record<string, unknown>

    if (!body || typeof body !== 'object') {
      return reply.status(400).send({ error: 'Invalid JSON body' })
    }

    const isForge = 'metis_version' in body
    const isRai = 'agent_id' in body && 'system_prompt' in body

    if (!isForge && !isRai) {
      return reply.status(400).send({ error: 'Unrecognized format. Expected .metis or .rai JSON.' })
    }

    if (isForge) {
      return importForge(body, projectId, db, reply)
    } else {
      return importRai(body, projectId, db, reply)
    }
  })
}

async function importForge(
  body: Record<string, unknown>,
  projectId: string,
  db: ReturnType<typeof getDb>,
  reply: import('fastify').FastifyReply
) {
  const data = body as {
    agent: {
      name: string
      instructions: string
      params_schema: Record<string, unknown>
      model: string
      temperature: number
      max_iterations: number
      action_behaviour: string
      output_schema: Record<string, unknown> | null
      memory_config: Record<string, unknown>
    }
    tools: Array<{
      name: string
      description: string
      input_schema: Record<string, unknown>
      output_schema: Record<string, unknown>
      steps: unknown[]
      auto_execute: boolean
      default_params: Record<string, unknown>
      execution_order: number
    }>
    knowledge_bases: Array<{ name: string }>
  }

  const { data: agent, error: agentErr } = await db
    .from('agents')
    .insert({
      project_id: projectId,
      name: data.agent.name + ' (imported)',
      instructions: data.agent.instructions,
      params_schema: data.agent.params_schema ?? {},
      model: data.agent.model,
      temperature: data.agent.temperature ?? 0,
      max_iterations: data.agent.max_iterations ?? 10,
      action_behaviour: data.agent.action_behaviour ?? 'always-ask',
      output_schema: data.agent.output_schema,
      memory_config: data.agent.memory_config ?? {
        compaction_threshold: 50,
        recent_window: 20,
        summary_model: 'anthropic/claude-haiku-4-5',
        kb_retrieval_enabled: false,
      },
    })
    .select('id, name')
    .single()
  if (agentErr || !agent) {
    return reply.status(500).send({ error: `Failed to create agent: ${agentErr?.message ?? 'unknown'}` })
  }

  let toolsCreated = 0
  for (const t of data.tools ?? []) {
    const { data: tool, error: toolErr } = await db
      .from('tools')
      .insert({
        project_id: projectId,
        name: t.name,
        description: t.description ?? '',
        input_schema: t.input_schema ?? {},
        output_schema: t.output_schema ?? {},
        steps: t.steps ?? [],
      })
      .select('id')
      .single()
    if (toolErr || !tool) continue

    await db.from('agent_tools').insert({
      agent_id: (agent as { id: string }).id,
      tool_id: (tool as { id: string }).id,
      auto_execute: t.auto_execute ?? false,
      default_params: t.default_params ?? {},
      execution_order: t.execution_order ?? toolsCreated,
    })
    toolsCreated++
  }

  return reply.status(201).send({
    data: {
      agent_id: (agent as { id: string }).id,
      agent_name: (agent as { name: string }).name,
      status: 'imported',
      tools_created: toolsCreated,
      format: 'metis',
    },
  })
}

async function importRai(
  body: Record<string, unknown>,
  projectId: string,
  db: ReturnType<typeof getDb>,
  reply: import('fastify').FastifyReply
) {
  const rai = body as {
    name?: string
    system_prompt?: string
    params?: Record<string, unknown>
    model?: string
    temperature?: number
    autonomy_limit?: number
    autonomy_limit_behaviour?: string
    actions?: Array<{
      chain_id: string
      action_behaviour: string
      title: string
      description: string
      default_values?: Record<string, unknown>
    }>
    knowledge?: unknown[]
  }

  const model = RAI_MODEL_MAP[rai.model ?? ''] ?? rai.model ?? 'anthropic/claude-sonnet-4-6'
  const actionBehaviour = rai.autonomy_limit_behaviour === 'always-ask' ? 'always-ask' : 'never-ask'

  const paramsSchema: Record<string, unknown> = {}
  const paramNames: string[] = []
  if (rai.params && Object.keys(rai.params).length > 0) {
    const properties: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(rai.params)) {
      properties[key] = {
        type: typeof val === 'number' ? 'number' : typeof val === 'boolean' ? 'boolean' : 'string',
        default: val,
      }
      paramNames.push(key)
    }
    Object.assign(paramsSchema, { type: 'object', properties })
  }

  // Scan instructions for ALL bare {{xxx}} patterns and rewrite to {{params.xxx}}
  // Also add any discovered params not already in the schema
  let instructions = rai.system_prompt ?? ''
  const bareParamMatches = instructions.matchAll(/\{\{(\w+)\}\}/g)
  const allBareNames = [...new Set([...bareParamMatches].map(m => m[1]))]

  const properties = ((paramsSchema.properties ?? {}) as Record<string, unknown>)
  for (const name of allBareNames) {
    // Rewrite {{name}} → {{params.name}}
    instructions = instructions.replace(
      new RegExp(`\\{\\{${name}\\}\\}`, 'g'),
      `{{params.${name}}}`
    )
    // Add to schema if not already there
    if (!properties[name]) {
      properties[name] = { type: 'string' }
      if (!paramNames.includes(name)) paramNames.push(name)
    }
  }
  if (Object.keys(properties).length > 0) {
    Object.assign(paramsSchema, { type: 'object', properties })
  }

  const { data: agent, error: agentErr } = await db
    .from('agents')
    .insert({
      project_id: projectId,
      name: (rai.name ?? 'Imported Agent') + ' (from Relevance AI)',
      instructions,
      params_schema: paramsSchema,
      model,
      temperature: rai.temperature ?? 0,
      max_iterations: rai.autonomy_limit ?? 10,
      action_behaviour: actionBehaviour,
      output_schema: null,
      memory_config: {
        compaction_threshold: 50,
        recent_window: 20,
        summary_model: 'anthropic/claude-haiku-4-5',
        kb_retrieval_enabled: false,
      },
    })
    .select('id, name')
    .single()
  if (agentErr || !agent) {
    return reply.status(500).send({ error: `Failed to create agent: ${agentErr?.message ?? 'unknown'}` })
  }

  let toolsCreated = 0
  const warnings: string[] = []
  for (const action of rai.actions ?? []) {
    const { data: tool, error: toolErr } = await db
      .from('tools')
      .insert({
        project_id: projectId,
        name: action.title ?? `action_${toolsCreated}`,
        description: action.description ?? '',
        input_schema: {},
        output_schema: {},
        steps: [],
        metadata: { needs_configuration: true, relevance_chain_id: action.chain_id },
      })
      .select('id')
      .single()
    if (toolErr || !tool) continue

    await db.from('agent_tools').insert({
      agent_id: (agent as { id: string }).id,
      tool_id: (tool as { id: string }).id,
      auto_execute: action.action_behaviour === 'never-ask',
      default_params: action.default_values ?? {},
      execution_order: toolsCreated,
    })
    toolsCreated++
  }

  if (toolsCreated > 0) {
    warnings.push(`${toolsCreated} tools imported as stubs — configure steps before enabling`)
  }

  return reply.status(201).send({
    data: {
      agent_id: (agent as { id: string }).id,
      agent_name: (agent as { name: string }).name,
      status: 'imported',
      tools_created: toolsCreated,
      tools_needing_configuration: toolsCreated,
      model_mapped: model,
      format: 'relevance_ai',
      warnings,
    },
  })
}
