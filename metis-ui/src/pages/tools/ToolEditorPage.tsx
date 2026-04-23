import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EditorLayout } from '../../app/layout/templates/EditorLayout'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { CanvasToolbar } from '../../components/tool-editor/CanvasToolbar'
import { NodeInspector } from '../../components/tool-editor/NodeInspector'
import { ToolCanvas } from '../../components/tool-editor/ToolCanvas'
import type {
  ToolCanvasNode,
  ToolDraft,
  ToolNodeDraft,
  ToolRunLog,
  ToolSchemaField,
} from '../../components/tool-editor/types'
import { findTool } from '../../lib/workbench-data'

function createSchemaField(name: string, type: ToolSchemaField['type'], required = false): ToolSchemaField {
  return {
    id: crypto.randomUUID(),
    name,
    type,
    required,
    description: '',
  }
}

function createSchemaJson(fields: ToolSchemaField[]) {
  return JSON.stringify(
    {
      type: 'object',
      properties: Object.fromEntries(
        fields.map((field) => [
          field.name || `field_${field.id.slice(0, 4)}`,
          {
            type: field.type,
            description: field.description,
          },
        ]),
      ),
      required: fields.filter((field) => field.required).map((field) => field.name).filter(Boolean),
    },
    null,
    2,
  )
}

function schemaJsonToFields(raw: string) {
  try {
    const parsed = JSON.parse(raw) as {
      properties?: Record<string, { type?: ToolSchemaField['type']; description?: string }>
      required?: string[]
    }

    return Object.entries(parsed.properties ?? {}).map(([name, definition]) =>
      createSchemaField(name, definition.type ?? 'string', parsed.required?.includes(name) ?? false),
    )
  } catch {
    return null
  }
}

function createInitialNodes(toolId?: string): ToolCanvasNode[] {
  const baseLabel = toolId ? toolId.replace('tool-', '').replace(/-/g, ' ') : 'tool'

  return [
    {
      id: 'node-input',
      label: 'Capture input',
      kind: 'Trigger',
      status: 'ready',
      description: `Receives the incoming ${baseLabel} payload and normalizes envelope data.`,
    },
    {
      id: 'node-normalize',
      label: 'Normalize payload',
      kind: 'Transform',
      status: 'ready',
      description: 'Maps raw fields into the canonical execution contract.',
    },
    {
      id: 'node-execute',
      label: 'Execute action',
      kind: 'API',
      status: 'running',
      description: 'Calls the underlying service, model, or external integration.',
    },
    {
      id: 'node-output',
      label: 'Return output',
      kind: 'Output',
      status: 'draft',
      description: 'Packages the response for the agent or upstream workflow.',
    },
  ]
}

function createInitialNodeDraft(nodes: ToolCanvasNode[], toolName: string): ToolNodeDraft {
  const first = nodes[0]

  return {
    id: first.id,
    label: first.label,
    kind: first.kind,
    status: first.status,
    description: first.description,
    enabled: true,
    retries: 1,
    timeout: 30,
    notes: `Primary entry point for ${toolName}.`,
  }
}

function createInitialDraft(toolId?: string): ToolDraft {
  const tool = toolId ? findTool(toolId) : undefined
  const schemaFields = [
    createSchemaField('query', 'string', true),
    createSchemaField('limit', 'number'),
  ]
  const fallbackName = `Tool ${toolId ?? ''}`.trim()

  return {
    name: tool?.name ?? (fallbackName || 'Tool editor'),
    description: tool?.description ?? 'Canvas-first tool editor for building and validating workflow steps.',
    schemaMode: 'easy',
    schemaFields,
    schemaJson: tool?.schema ? JSON.stringify(tool.schema, null, 2) : createSchemaJson(schemaFields),
    runLogs: [
      {
        id: crypto.randomUUID(),
        time: 'Today 09:08',
        tone: 'success',
        message: 'Tool draft loaded from the local demo dataset.',
      },
      {
        id: crypto.randomUUID(),
        time: 'Today 09:09',
        tone: 'info',
        message: 'Canvas is ready for node-level runs and end-to-end execution.',
      },
    ],
    output: JSON.stringify(
      {
        toolId: tool?.id ?? toolId ?? 'unassigned',
        status: 'idle',
        note: 'Run the tool to populate the latest output.',
      },
      null,
      2,
    ),
  }
}

function createInitialNodeState(toolId?: string) {
  const nodes = createInitialNodes(toolId)
  const nodeDraft = createInitialNodeDraft(nodes, toolId ?? 'tool')

  return {
    nodes,
    nodeDraft,
    selectedNodeId: null as string | null,
  }
}

function appendLog(logs: ToolRunLog[], tone: ToolRunLog['tone'], message: string): ToolRunLog[] {
  return [
    ...logs,
    {
      id: crypto.randomUUID(),
      time: new Intl.DateTimeFormat('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'UTC',
      }).format(new Date()),
      tone,
      message,
    },
  ]
}

export function ToolEditorPage() {
  const { toolId } = useParams()
  const tool = toolId ? findTool(toolId) : undefined

  const initialState = useMemo(() => createInitialDraft(toolId), [toolId])
  const initialNodeState = useMemo(() => createInitialNodeState(toolId), [toolId])

  const [toolDraft, setToolDraft] = useState(initialState)
  const [nodes, setNodes] = useState(initialNodeState.nodes)
  const [nodeDraft, setNodeDraft] = useState(initialNodeState.nodeDraft)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(initialNodeState.selectedNodeId)

  useEffect(() => {
    setToolDraft(createInitialDraft(toolId))
    const nextNodes = createInitialNodes(toolId)
    setNodes(nextNodes)
    setNodeDraft(createInitialNodeDraft(nextNodes, toolId ?? 'tool'))
    setSelectedNodeId(null)
  }, [toolId])

  const selectedNode = selectedNodeId ? nodes.find((node) => node.id === selectedNodeId) ?? null : null

  function selectNode(nodeId: string) {
    const node = nodes.find((item) => item.id === nodeId)

    setSelectedNodeId(nodeId)

    if (node) {
      setNodeDraft(createInitialNodeDraft([node], tool?.name ?? toolId ?? 'tool'))
    }
  }

  function updateToolDraft(next: ToolDraft) {
    setToolDraft(next)
  }

  function updateNodeDraft(next: ToolNodeDraft) {
    setNodeDraft(next)
    setNodes((current) =>
      current.map((node) =>
        node.id === next.id
          ? {
              ...node,
              label: next.label,
              kind: next.kind,
              status: next.status,
              description: next.description,
            }
          : node,
      ),
    )
  }

  function updateSchemaField(fieldId: string, next: Partial<ToolSchemaField>) {
    setToolDraft((current) => {
      const schemaFields = current.schemaFields.map((field) => (field.id === fieldId ? { ...field, ...next } : field))

      return {
        ...current,
        schemaFields,
        schemaJson: current.schemaMode === 'easy' ? createSchemaJson(schemaFields) : current.schemaJson,
      }
    })
  }

  function addSchemaField() {
    setToolDraft((current) => {
      const schemaFields = [...current.schemaFields, createSchemaField('new_field', 'string')]

      return {
        ...current,
        schemaFields,
        schemaJson: current.schemaMode === 'easy' ? createSchemaJson(schemaFields) : current.schemaJson,
      }
    })
  }

  function removeSchemaField(fieldId: string) {
    setToolDraft((current) => {
      const schemaFields = current.schemaFields.filter((field) => field.id !== fieldId)

      return {
        ...current,
        schemaFields,
        schemaJson: current.schemaMode === 'easy' ? createSchemaJson(schemaFields) : current.schemaJson,
      }
    })
  }

  function changeSchemaMode(mode: ToolDraft['schemaMode']) {
    setToolDraft((current) => {
      if (mode === current.schemaMode) {
        return current
      }

      if (mode === 'expert') {
        return {
          ...current,
          schemaMode: mode,
          schemaJson: createSchemaJson(current.schemaFields),
        }
      }

      const nextFields = schemaJsonToFields(current.schemaJson)

      return {
        ...current,
        schemaMode: mode,
        schemaFields: nextFields ?? current.schemaFields,
      }
    })
  }

  function addNode() {
    const newNode = {
      id: `node-${nodes.length + 1}`,
      label: `Custom step ${nodes.length + 1}`,
      kind: 'Transform',
      status: 'draft',
      description: 'Insert a new processing step and configure it in the inspector.',
    }

    setNodes((current) => [...current, newNode])
    setSelectedNodeId(newNode.id)
    setNodeDraft({
      id: newNode.id,
      label: newNode.label,
      kind: newNode.kind,
      status: newNode.status,
      description: newNode.description,
      enabled: true,
      retries: 1,
      timeout: 30,
      notes: 'Newly added step.',
    })
    setToolDraft((current) => ({
      ...current,
      runLogs: appendLog(current.runLogs, 'info', `Added ${newNode.label} to the flow.`),
    }))
  }

  function addTestInput() {
    setToolDraft((current) => ({
      ...current,
      runLogs: appendLog(current.runLogs, 'warning', 'Loaded the test input payload into the canvas.'),
      output: JSON.stringify(
        {
          testInput: true,
          nodeCount: nodes.length,
        },
        null,
        2,
      ),
    }))
  }

  function runNode(nodeId: string) {
    const node = nodes.find((item) => item.id === nodeId)

    if (!node) {
      return
    }

    selectNode(node.id)
    setToolDraft((current) => ({
      ...current,
      runLogs: appendLog(current.runLogs, 'success', `Ran ${node.label} only.`),
      output: JSON.stringify(
        {
          node: node.label,
          mode: 'single-node',
          status: 'success',
        },
        null,
        2,
      ),
    }))
  }

  function runFromNode(nodeId: string) {
    const node = nodes.find((item) => item.id === nodeId)

    if (!node) {
      return
    }

    selectNode(node.id)
    setToolDraft((current) => ({
      ...current,
      runLogs: appendLog(current.runLogs, 'success', `Ran from ${node.label} through the end of the tool.`),
      output: JSON.stringify(
        {
          node: node.label,
          mode: 'from-selected-node',
          status: 'success',
          remainingNodes: nodes.length - nodes.findIndex((item) => item.id === nodeId),
        },
        null,
        2,
      ),
    }))
  }

  function runTool() {
    setToolDraft((current) => ({
      ...current,
      runLogs: appendLog(current.runLogs, 'success', `Executed ${current.name} across ${nodes.length} nodes.`),
      output: JSON.stringify(
        {
          tool: current.name,
          status: 'complete',
          nodes: nodes.length,
          selectedNode: selectedNode?.label ?? 'none',
        },
        null,
        2,
      ),
    }))
  }

  const selectedNodeLabel = selectedNode?.label

  return (
    <EditorLayout
      className="tool-editor-layout"
      title={toolDraft.name}
      description={tool?.notes ?? 'Canvas-first tool editor with node-level execution controls and inspector modes.'}
      toolbar={
        <>
          <Link className="ui-button ui-button--outline" to="/tools">
            Back to tools
          </Link>
          <StatusBadge status={selectedNode ? 'running' : 'ready'} label={selectedNodeLabel ?? 'Tool config'} />
        </>
      }
      sidebar={
        <NodeInspector
          selectedNode={selectedNode ? { ...nodeDraft, ...selectedNode } : null}
          toolDraft={toolDraft}
          onToolDraftChange={updateToolDraft}
          onNodeDraftChange={updateNodeDraft}
          onSchemaModeChange={changeSchemaMode}
          onSchemaFieldChange={updateSchemaField}
          onAddSchemaField={addSchemaField}
          onRemoveSchemaField={removeSchemaField}
          onClearSelection={() => setSelectedNodeId(null)}
        />
      }
    >
      <div className="tool-editor-stack">
        <CanvasToolbar
          nodeCount={nodes.length}
          selectedNodeLabel={selectedNodeLabel}
          onAddNode={addNode}
          onTestInput={addTestInput}
          onRunTool={runTool}
        />

        <ToolCanvas
          nodes={nodes}
          selectedNodeId={selectedNodeId}
          onSelectNode={selectNode}
          onRunNode={runNode}
          onRunFromNode={runFromNode}
        />

        <section className="tool-editor-console surface">
          <div className="tool-editor-console__head">
            <div>
              <p className="tool-editor-console__eyebrow">Run console</p>
              <h3 className="tool-editor-console__title">Latest tool output</h3>
            </div>
            <StatusBadge status={selectedNode ? 'running' : 'draft'} label={selectedNode ? 'Node focused' : 'Tool ready'} />
          </div>
          <pre className="tool-editor-console__output">{toolDraft.output}</pre>
        </section>
      </div>
    </EditorLayout>
  )
}
