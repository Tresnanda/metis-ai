import { runLLMStep } from './steps/llm.step.js'
import { runAPIStep, type APIStepConfig } from './steps/api.step.js'
import { runCodeStep, type CodeStepConfig } from './steps/code.step.js'
import { runKbStep, type KbStepConfig } from './steps/kb.step.js'
import { runTransformStep, type TransformStepConfig } from './steps/transform.step.js'
import { runMCPStep, type MCPStepConfig } from './steps/mcp.step.js'
import { resolveValue } from './steps/llm.step.js'
import type { ChatMessage } from './steps/llm.step.js'
import type { Tool, Step, StepContext } from '../../types.js'

export interface ToolRunResult {
  steps: Record<string, unknown>
  final_output: unknown
}

interface LoopStepConfig {
  array: string
  steps: Step[]
}

interface ConditionStepConfig {
  mode: 'simple' | 'advanced'
  expression?: string
  js_expression?: string
  true_steps: Step[]
  false_steps: Step[]
}

export class ToolRunner {
  async runTool(
    tool: Tool,
    messages: ChatMessage[],
    context: StepContext,
    agentDefaults: { model: string; temperature: number }
  ): Promise<ToolRunResult> {
    const stepOutputs = await this.runSubSteps(tool.steps, messages, context, agentDefaults)
    const values = Object.values(stepOutputs)
    return { steps: stepOutputs, final_output: values[values.length - 1] ?? null }
  }

  async runSubSteps(
    steps: Step[],
    messages: ChatMessage[],
    context: StepContext,
    agentDefaults: { model: string; temperature: number }
  ): Promise<Record<string, unknown>> {
    const stepOutputs: Record<string, unknown> = {}
    for (const step of steps) {
      const stepCtx: StepContext = {
        ...context,
        steps: { ...context.steps, ...stepOutputs },
      }
      const output = await this.runStep(step, messages, stepCtx, agentDefaults)
      stepOutputs[step.name] = output
    }
    return stepOutputs
  }

  async runSingleStep(
    step: Step,
    messages: ChatMessage[],
    context: StepContext,
    agentDefaults: { model: string; temperature: number }
  ): Promise<{ output: unknown; duration_ms: number; error?: string }> {
    const start = Date.now()
    try {
      const output = await this.runStep(step, messages, context, agentDefaults)
      return { output, duration_ms: Date.now() - start }
    } catch (err) {
      return {
        output: null,
        duration_ms: Date.now() - start,
        error: err instanceof Error ? err.message : String(err),
      }
    }
  }

  async runStep(
    step: Step,
    messages: ChatMessage[],
    context: StepContext,
    agentDefaults: { model: string; temperature: number }
  ): Promise<unknown> {
    switch (step.type) {
      case 'LLM_STEP':
        return runLLMStep(step.config, messages as unknown as Array<{ role: string; content: string }>, agentDefaults.model, agentDefaults.temperature, context, context.secrets?.OPENROUTER_API_KEY)

      case 'API_STEP':
        return runAPIStep(step.config as unknown as APIStepConfig, context)

      case 'CODE_STEP':
        return runCodeStep(
          step.config as unknown as CodeStepConfig,
          context.params as Record<string, unknown>,
          context.secrets
        )

      case 'KB_STEP':
        return runKbStep(step.config as unknown as KbStepConfig)

      case 'MCP_STEP':
        return runMCPStep(step.config as unknown as MCPStepConfig, context)

      case 'TRANSFORM_STEP':
        return runTransformStep(step.config as unknown as TransformStepConfig, context)

      case 'LOOP_STEP': {
        const config = step.config as unknown as LoopStepConfig
        const rawArray = resolveValue(config.array, context)
        if (!Array.isArray(rawArray)) {
          throw new Error(`LOOP_STEP "${step.name}": array expression "${config.array}" did not resolve to an array (got ${typeof rawArray})`)
        }
        const results: unknown[] = []
        for (const item of rawArray) {
          const itemCtx: StepContext = {
            ...context,
            params: { ...context.params, item },
          }
          const subOutputs = await this.runSubSteps(config.steps ?? [], messages, itemCtx, agentDefaults)
          const vals = Object.values(subOutputs)
          results.push(vals[vals.length - 1] ?? null)
        }
        return { results }
      }

      case 'CONDITION_STEP': {
        const config = step.config as unknown as ConditionStepConfig
        const condition = this.evaluateCondition(config, context)
        const subSteps = condition ? (config.true_steps ?? []) : (config.false_steps ?? [])
        const branch = condition ? 'true' : 'false'
        const subOutputs = await this.runSubSteps(subSteps, messages, context, agentDefaults)
        const vals = Object.values(subOutputs)
        return { branch, result: vals[vals.length - 1] ?? null }
      }

      default:
        throw new Error(`Unknown step type: ${(step as Step).type}`)
    }
  }

  private evaluateCondition(config: ConditionStepConfig, context: StepContext): boolean {
    if (config.mode === 'advanced' && config.js_expression) {
      try {
        // eslint-disable-next-line no-new-func
        const fn = new Function('steps', 'params', `return !!(${config.js_expression})`)
        return fn(context.steps, context.params) as boolean
      } catch {
        return false
      }
    }

    // Simple mode: "{{steps.x.field}} == \"active\""
    const expr = config.expression ?? ''
    const operators = ['>=', '<=', '!=', '==', '>', '<', 'includes', 'startsWith', 'endsWith']
    for (const op of operators) {
      const idx = expr.indexOf(` ${op} `)
      if (idx === -1) continue
      const leftRaw = expr.slice(0, idx).trim()
      const rightRaw = expr.slice(idx + op.length + 2).trim()

      // Resolve left side (may be {{interpolation}} or literal)
      const left = leftRaw.startsWith('{{')
        ? resolveValue(leftRaw, context)
        : (leftRaw.startsWith('"') || leftRaw.startsWith("'")) ? leftRaw.slice(1, -1) : leftRaw

      // Resolve right side (literal string or number)
      const right = (rightRaw.startsWith('"') || rightRaw.startsWith("'"))
        ? rightRaw.slice(1, -1)
        : isNaN(Number(rightRaw)) ? rightRaw : Number(rightRaw)

      switch (op) {
        case '==': return String(left) === String(right)
        case '!=': return String(left) !== String(right)
        case '>': return Number(left) > Number(right)
        case '<': return Number(left) < Number(right)
        case '>=': return Number(left) >= Number(right)
        case '<=': return Number(left) <= Number(right)
        case 'includes': return String(left).includes(String(right))
        case 'startsWith': return String(left).startsWith(String(right))
        case 'endsWith': return String(left).endsWith(String(right))
      }
    }
    return false
  }
}
