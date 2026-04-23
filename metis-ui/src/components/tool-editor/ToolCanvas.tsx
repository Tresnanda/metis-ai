import { Button } from '../ui/button'
import { StatusBadge } from '../shared/StatusBadge'
import { cn } from '../../lib/cn'
import type { ToolCanvasNode } from './types'

export interface ToolCanvasProps {
  nodes: ToolCanvasNode[]
  selectedNodeId: string | null
  onSelectNode: (nodeId: string) => void
  onRunNode: (nodeId: string) => void
  onRunFromNode: (nodeId: string) => void
  className?: string
}

export function ToolCanvas({
  nodes,
  selectedNodeId,
  onSelectNode,
  onRunNode,
  onRunFromNode,
  className,
}: ToolCanvasProps) {
  return (
    <section className={cn('tool-canvas surface', className)}>
      <div className="tool-canvas__surface">
        <div className="tool-canvas__head">
          <div>
            <p className="tool-canvas__eyebrow">Canvas</p>
            <h3 className="tool-canvas__title">Step 1 to end</h3>
          </div>
          <StatusBadge status={selectedNodeId ? 'running' : 'draft'} label={selectedNodeId ? 'Node focused' : 'Idle'} />
        </div>

        <div className="tool-canvas__rail" aria-hidden="true" />

        <div className="tool-canvas__nodes">
          {nodes.map((node, index) => {
            const selected = node.id === selectedNodeId

            return (
              <article
                key={node.id}
                className={cn('tool-node', selected && 'tool-node--selected')}
                onClick={() => onSelectNode(node.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    onSelectNode(node.id)
                  }
                }}
              >
                <div className="tool-node__index">{String(index + 1).padStart(2, '0')}</div>
                <div className="tool-node__body">
                  <div className="tool-node__head">
                    <div>
                      <p className="tool-node__kind">{node.kind}</p>
                      <h4 className="tool-node__title">{node.label}</h4>
                    </div>
                    <StatusBadge status={node.status} />
                  </div>

                  <p className="tool-node__copy">{node.description}</p>

                  <div className="tool-node__actions">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(event) => {
                        event.stopPropagation()
                        onRunNode(node.id)
                      }}
                    >
                      Run this node only
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={(event) => {
                        event.stopPropagation()
                        onRunFromNode(node.id)
                      }}
                    >
                      Run from this node to end
                    </Button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
