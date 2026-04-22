import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import type { Tool } from '../../types.js'
import { ToolRunner } from '../../modules/tool-runner/tool-runner.js'
import { SecretsService } from '../../modules/secrets/secrets.service.js'
import type { StepContext } from '../../types.js'
import type { ChatMessage } from '../../modules/tool-runner/steps/llm.step.js'

export async function registerToolRoutes(app: FastifyInstance) {
  app.get('/api/v1/tools', async (req) => {
    const db = getDb()
    const { data, error } = await db.from('tools').select('*').eq('project_id', req.project_id)
    if (error) throw error
    return { data }
  })

  app.get<{ Params: { id: string } }>('/api/v1/tools/:id', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db.from('tools').select('*').eq('id', req.params.id).eq('project_id', req.project_id).single()
    if (error || !data) return reply.status(404).send({ error: 'Tool not found' })
    return { data }
  })

  app.post<{ Body: Partial<Tool> }>('/api/v1/tools', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('tools')
      .insert({ ...req.body, project_id: req.project_id })
      .select()
      .single()
    if (error) throw error
    return reply.status(201).send({ data })
  })

  app.patch<{ Params: { id: string }; Body: Partial<Tool> }>('/api/v1/tools/:id', async (req, reply) => {
    const db = getDb()
    const { data, error } = await db
      .from('tools')
      .update({ ...req.body, updated_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .eq('project_id', req.project_id)
      .select()
      .single()
    if (error || !data) return reply.status(404).send({ error: 'Tool not found' })
    return { data }
  })

  app.delete<{ Params: { id: string } }>('/api/v1/tools/:id', async (req, reply) => {
    const db = getDb()
    const { error } = await db.from('tools').delete().eq('id', req.params.id).eq('project_id', req.project_id)
    if (error) throw error
    return reply.status(204).send()
  })

  // Run a single step with test input
  app.post<{ Params: { id: string }; Body: { step_index: number; input: Record<string, unknown>; pinned_outputs?: Record<string, unknown> } }>(
    '/api/v1/tools/:id/run-step',
    async (req, reply) => {
      const db = getDb()
      const { data: tool, error } = await db.from('tools').select('*').eq('id', req.params.id).eq('project_id', req.project_id).single()
      if (error || !tool) return reply.status(404).send({ error: 'Tool not found' })

      const { step_index, input, pinned_outputs = {} } = req.body
      const steps = (tool as Tool).steps
      if (step_index < 0 || step_index >= steps.length) {
        return reply.status(400).send({ error: `Invalid step_index: ${step_index}` })
      }

      const secrets = await new SecretsService().getSecrets(req.project_id)
      const context: StepContext = { params: input, steps: pinned_outputs, secrets }
      const runner = new ToolRunner()
      const messages: ChatMessage[] = [{ role: 'system', content: 'You are a tool step executor.' }]
      const agentDefaults = { model: 'google/gemini-2.5-flash', temperature: 0 }

      const result = await runner.runSingleStep(steps[step_index], messages, context, agentDefaults)
      return reply.send({ data: result })
    }
  )

  // Run full tool pipeline with test input
  app.post<{ Params: { id: string }; Body: { input: Record<string, unknown> } }>(
    '/api/v1/tools/:id/run',
    async (req, reply) => {
      const db = getDb()
      const { data: tool, error } = await db.from('tools').select('*').eq('id', req.params.id).eq('project_id', req.project_id).single()
      if (error || !tool) return reply.status(404).send({ error: 'Tool not found' })

      const { input } = req.body
      const secrets = await new SecretsService().getSecrets(req.project_id)
      const context: StepContext = { params: input, steps: {}, secrets }
      const messages: ChatMessage[] = [{ role: 'system', content: 'You are a tool step executor.' }]
      const agentDefaults = { model: 'google/gemini-2.5-flash', temperature: 0 }

      const runner = new ToolRunner()
      const stepResults: Record<string, { output: unknown; duration_ms: number; error?: string }> = {}
      const totalStart = Date.now()

      for (const step of (tool as Tool).steps) {
        const result = await runner.runSingleStep(step, messages, context, agentDefaults)
        stepResults[step.name] = result

        if (result.error) {
          return reply.send({
            data: {
              steps: stepResults,
              final_output: null,
              total_duration_ms: Date.now() - totalStart,
              error: `Step '${step.name}' failed: ${result.error}`,
            },
          })
        }

        context.steps[step.name] = result.output
      }

      const stepNames = Object.keys(stepResults)
      const finalOutput = stepNames.length > 0 ? stepResults[stepNames[stepNames.length - 1]].output : null

      return reply.send({
        data: {
          steps: stepResults,
          final_output: finalOutput,
          total_duration_ms: Date.now() - totalStart,
        },
      })
    }
  )
}
