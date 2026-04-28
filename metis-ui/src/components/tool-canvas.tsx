import { memo } from "react"
import {
  Background,
  Controls,
  Handle,
  MiniMap,
  Position,
  ReactFlow,
  ReactFlowProvider,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"

import { Badge } from "@/components/ui/badge"
import { toolEdges, toolNodes } from "@/data/mock"

type ToolCanvasProps = {
  nodes?: Node[]
  edges?: Edge[]
  onNodeSelect?: (nodeId: string) => void
}

function MetisNode({ data }: NodeProps) {
  return (
    <div className="w-44 rounded-lg border bg-background shadow-sm">
      <Handle
        type="target"
        position={Position.Left}
        className="!size-2.5 !border-2 !border-background !bg-[#0066ff]"
      />
      <div className="flex flex-col gap-2 p-3">
        <Badge
          variant="secondary"
          className="w-fit rounded-sm border-0 px-2 py-0.5 text-[10px] uppercase tracking-wider"
        >
          Step
        </Badge>
        <div className="flex items-start gap-2.5">
          <div
            className="size-7 rounded-md border"
            style={{ backgroundColor: String(data.tone ?? "#e5e5e5") }}
          />
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold">
              {data.title as string}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {data.subtitle as string}
            </div>
          </div>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!size-2.5 !border-2 !border-background !bg-[#0066ff]"
      />
    </div>
  )
}

const nodeTypes = { metis: memo(MetisNode) }

export function ToolCanvas({
  nodes = toolNodes,
  edges = toolEdges,
  onNodeSelect,
}: ToolCanvasProps) {
  return (
    <ReactFlowProvider>
      <div className="h-[480px] overflow-hidden rounded-lg border bg-muted/50">
        <ReactFlow
          fitView
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          proOptions={{ hideAttribution: true }}
          onNodeClick={(_, node) => onNodeSelect?.(node.id)}
        >
          <MiniMap
            pannable
            zoomable
            className="!rounded-lg !border !bg-background"
            nodeColor={() => "#e5e5e5"}
          />
          <Controls className="!shadow-none" />
          <Background gap={20} color="rgba(0,0,0,0.06)" />
        </ReactFlow>
      </div>
    </ReactFlowProvider>
  )
}
