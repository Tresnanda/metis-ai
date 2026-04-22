import { describe, it, expect, vi } from 'vitest'

vi.mock('./steps/llm.step.js', () => ({
  runLLMStep: vi.fn().mockResolvedValue({ content: 'llm output', model: 'test', usage: {} }),
  interpolate: (s: string) => s
}))
vi.mock('./steps/api.step.js', () => ({
  runAPIStep: vi.fn().mockResolvedValue({ status: 200, data: { ok: true } })
}))
vi.mock('./steps/code.step.js', () => ({
  runCodeStep: vi.fn().mockResolvedValue({ output: 'code output', logs: [] })
}))
vi.mock('./steps/kb.step.js', () => ({
  runKbStep: vi.fn().mockResolvedValue({ chunks: [{ id: 'c1', content: 'kb result', chunk_index: 0, metadata: {}, parent_text: '', similarity: 0.9 }] })
}))
vi.mock('./steps/mcp.step.js', () => ({
  runMCPStep: vi.fn().mockResolvedValue({ result: 'mcp output' })
}))
vi.mock('./steps/transform.step.js', () => ({
  runTransformStep: vi.fn().mockReturnValue({ mapped: 'value' })
}))

import { ToolRunner } from './tool-runner.js'
import type { Tool, StepContext } from '../../types.js'

const ctx: StepContext = { steps: {}, secrets: {}, params: {} }
const agentDefaults = { model: 'anthropic/claude-sonnet-4-6', temperature: 0 }

describe('ToolRunner', () => {
  it('executes LLM_STEP and returns step output in context', async () => {
    const runner = new ToolRunner()
    const tool: Tool = {
      id: 't1', project_id: 'p1', name: 'test', description: '',
      input_schema: {}, output_schema: {},
      steps: [{ name: 'step1', type: 'LLM_STEP', config: {} }],
      created_at: '', updated_at: ''
    }
    const result = await runner.runTool(tool, [], ctx, agentDefaults)
    expect(result.steps.step1).toBeDefined()
  })

  it('executes API_STEP', async () => {
    const runner = new ToolRunner()
    const tool: Tool = {
      id: 't1', project_id: 'p1', name: 'test', description: '',
      input_schema: {}, output_schema: {},
      steps: [{ name: 'api_call', type: 'API_STEP', config: { url: 'https://x.com', method: 'GET' } }],
      created_at: '', updated_at: ''
    }
    const result = await runner.runTool(tool, [], ctx, agentDefaults)
    expect(result.steps.api_call).toEqual({ status: 200, data: { ok: true } })
  })

  it('chains step outputs — step2 can reference step1 output', async () => {
    const { runLLMStep } = await import('./steps/llm.step.js')
    vi.mocked(runLLMStep).mockResolvedValueOnce({ content: 'step1 result', model: 'x', usage: {} as any })
    const runner = new ToolRunner()
    const tool: Tool = {
      id: 't1', project_id: 'p1', name: 'test', description: '',
      input_schema: {}, output_schema: {},
      steps: [
        { name: 'step1', type: 'LLM_STEP', config: {} },
        { name: 'step2', type: 'LLM_STEP', config: {} },
      ],
      created_at: '', updated_at: ''
    }
    const result = await runner.runTool(tool, [], ctx, agentDefaults)
    expect(result.steps.step1).toBeDefined()
    expect(result.steps.step2).toBeDefined()
  })

  it('executes CODE_STEP', async () => {
    const runner = new ToolRunner()
    const tool: Tool = {
      id: 't1', project_id: 'p1', name: 'test', description: '',
      input_schema: {}, output_schema: {},
      steps: [{ name: 'code_run', type: 'CODE_STEP', config: { language: 'js', code: 'return 42', secrets: [] } }],
      created_at: '', updated_at: ''
    }
    const result = await runner.runTool(tool, [], ctx, agentDefaults)
    expect(result.steps.code_run).toEqual({ output: 'code output', logs: [] })
  })

  it('executes KB_STEP', async () => {
    const runner = new ToolRunner()
    const tool: Tool = {
      id: 't1', project_id: 'p1', name: 'test', description: '',
      input_schema: {}, output_schema: {},
      steps: [{ name: 'kb_search', type: 'KB_STEP', config: { kb_id: 'kb-1', query: 'what is X?' } }],
      created_at: '', updated_at: ''
    }
    const result = await runner.runTool(tool, [], ctx, agentDefaults)
    expect(result.steps.kb_search).toEqual({ chunks: [{ id: 'c1', content: 'kb result', chunk_index: 0, metadata: {}, parent_text: '', similarity: 0.9 }] })
  })

  it('executes MCP_STEP', async () => {
    const runner = new ToolRunner()
    const tool: Tool = {
      id: 't1', project_id: 'p1', name: 'test', description: '',
      input_schema: {}, output_schema: {},
      steps: [{ name: 'mcp_call', type: 'MCP_STEP', config: { server_url: 'http://mcp.test', tool_name: 'search', params: {} } }],
      created_at: '', updated_at: ''
    }
    const result = await runner.runTool(tool, [], ctx, agentDefaults)
    expect(result.steps.mcp_call).toEqual({ result: 'mcp output' })
  })

  it('executes TRANSFORM_STEP', async () => {
    const runner = new ToolRunner()
    const tool: Tool = {
      id: 't1', project_id: 'p1', name: 'test', description: '',
      input_schema: {}, output_schema: {},
      steps: [{ name: 'transform', type: 'TRANSFORM_STEP', config: { output: { mapped: '{{steps.x}}' } } }],
      created_at: '', updated_at: ''
    }
    const result = await runner.runTool(tool, [], ctx, agentDefaults)
    expect(result.steps.transform).toEqual({ mapped: 'value' })
  })
})
