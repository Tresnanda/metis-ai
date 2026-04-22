import type { FastifyInstance } from 'fastify'
import { getDb } from '../../db/client.js'
import { ToolRunner } from '../../modules/tool-runner/tool-runner.js'
import { SecretsService } from '../../modules/secrets/secrets.service.js'
import type { StepContext } from '../../types.js'

const DEFAULT_MODEL = 'google/gemini-2.0-flash-001'
const DEFAULT_TEMPERATURE = 0.7

interface RunToolBody {
  params?: Record<string, unknown>
  user_message?: string
  model?: string
  temperature?: number
  triggered_by?: 'api' | 'ui'
}

export async function registerToolRunRoutes(app: FastifyInstance) {
  // POST /api/v1/tools/:id/runs — trigger a persistent tool execution (saves to tool_runs)
  app.post<{ Params: { id: string }; Body: RunToolBody }>(
    '/api/v1/tools/:id/runs',
    async (req, reply) => {
      const db = getDb()
      const toolId = req.params.id
      const {
        params: inputParams = {},
        user_message,
        model = DEFAULT_MODEL,
        temperature = DEFAULT_TEMPERATURE,
        triggered_by = 'api',
      } = req.body ?? {}

      // Fetch tool — scoped to caller's project
      const { data: tool, error: toolErr } = await db
        .from('tools')
        .select('*')
        .eq('id', toolId)
        .eq('project_id', req.project_id)
        .single()
      if (toolErr || !tool) return reply.status(404).send({ error: 'Tool not found' })

      const projectId: string = tool.project_id

      // Fetch secrets via SecretsService (matches rest of codebase)
      const secrets = await new SecretsService().getSecrets(projectId)

      // Insert tool_run row with status 'running'
      const { data: runRow, error: insertErr } = await db
        .from('tool_runs')
        .insert({
          tool_id: toolId,
          project_id: projectId,
          status: 'running',
          input: inputParams,
          triggered_by,
        })
        .select('id')
        .single()
      if (insertErr || !runRow) return reply.status(500).send({ error: 'Failed to create tool run' })

      const runId: string = runRow.id

      // Execute the tool (synchronous in handler)
      const runner = new ToolRunner()
      const messages = user_message
        ? [{ role: 'user' as const, content: user_message }]
        : []
      const context: StepContext = { steps: {}, params: inputParams, secrets }
      const agentDefaults = { model, temperature }

      // Build trace during execution
      const trace: Array<{
        step_name: string
        step_type: string
        input: unknown
        output: unknown
        duration_ms: number
        timestamp: string
      }> = []

      try {
        // Run all steps, accumulating context.steps in-place
        for (const step of tool.steps ?? []) {
          const start = Date.now()
          const timestamp = new Date().toISOString()
          const output = await runner.runStep(step, messages, context, agentDefaults)
          const duration_ms = Date.now() - start
          context.steps[step.name] = output
          trace.push({ step_name: step.name, step_type: step.type, input: step.config, output, duration_ms, timestamp })
        }

        const values = Object.values(context.steps)
        const finalOutput = values[values.length - 1] ?? null

        await db.from('tool_runs').update({
          status: 'completed',
          output: finalOutput as Record<string, unknown>,
          trace,
          completed_at: new Date().toISOString(),
        }).eq('id', runId)

        return { data: { run_id: runId, status: 'completed' } }
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : String(err)
        await db.from('tool_runs').update({
          status: 'failed',
          error: errorMsg,
          trace,
          completed_at: new Date().toISOString(),
        }).eq('id', runId)

        return reply.status(422).send({ data: { run_id: runId, status: 'failed', error: errorMsg } })
      }
    }
  )

  // GET /api/v1/tool-runs — list tool runs for the project
  app.get<{ Querystring: { tool_id?: string; status?: string; limit?: string } }>(
    '/api/v1/tool-runs',
    async (req) => {
      const db = getDb()
      const limitRaw = parseInt(String(req.query.limit ?? '50'), 10)
      const limit = Math.min(isNaN(limitRaw) ? 50 : limitRaw, 200)
      let query = db
        .from('tool_runs')
        .select('id, tool_id, project_id, status, input, output, error, triggered_by, started_at, completed_at')
        .eq('project_id', req.project_id)
      if (req.query.tool_id) query = query.eq('tool_id', req.query.tool_id)
      if (req.query.status) query = query.eq('status', req.query.status)
      const { data, error } = await query.order('started_at', { ascending: false }).limit(limit)
      if (error) throw error
      return { data }
    }
  )

  // GET /api/v1/tool-runs/:id — single tool run with full trace
  app.get<{ Params: { id: string } }>(
    '/api/v1/tool-runs/:id',
    async (req, reply) => {
      const db = getDb()
      const { data, error } = await db
        .from('tool_runs')
        .select('*')
        .eq('id', req.params.id)
        .eq('project_id', req.project_id)
        .single()
      if (error || !data) return reply.status(404).send({ error: 'Tool run not found' })
      return { data }
    }
  )
}
