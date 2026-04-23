import { Button } from '../ui/button'
import { cn } from '../../lib/cn'

export interface CanvasToolbarProps {
  nodeCount: number
  selectedNodeLabel?: string
  onAddNode: () => void
  onTestInput: () => void
  onRunTool: () => void
  className?: string
}

export function CanvasToolbar({
  nodeCount,
  selectedNodeLabel,
  onAddNode,
  onTestInput,
  onRunTool,
  className,
}: CanvasToolbarProps) {
  return (
    <div className={cn('tool-canvas-toolbar', className)}>
      <div>
        <p className="tool-canvas-toolbar__eyebrow">Canvas controls</p>
        <h3 className="tool-canvas-toolbar__title">Workflow canvas</h3>
        <p className="tool-canvas-toolbar__copy">
          {selectedNodeLabel ? `Focused on ${selectedNodeLabel}.` : 'Build, test, and run the tool from the canvas.'}
        </p>
      </div>

      <div className="tool-canvas-toolbar__actions">
        <Button variant="outline" onClick={onAddNode}>
          + Add Node
        </Button>
        <Button variant="secondary" onClick={onTestInput}>
          Test Input
        </Button>
        <Button onClick={onRunTool}>Run Tool</Button>
      </div>

      <p className="tool-canvas-toolbar__meta">{nodeCount} nodes in the flow</p>
    </div>
  )
}
