import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Select } from '../ui/select'
import { StatusBadge } from '../shared/StatusBadge'
import { Textarea } from '../ui/textarea'
import { cn } from '../../lib/cn'
import type { ToolDraft, ToolNodeDraft, ToolSchemaField } from './types'

export interface NodeInspectorProps {
  selectedNode: ToolNodeDraft | null
  toolDraft: ToolDraft
  onToolDraftChange: (next: ToolDraft) => void
  onNodeDraftChange: (next: ToolNodeDraft) => void
  onSchemaModeChange: (mode: ToolDraft['schemaMode']) => void
  onSchemaFieldChange: (fieldId: string, next: Partial<ToolSchemaField>) => void
  onAddSchemaField: () => void
  onRemoveSchemaField: (fieldId: string) => void
  onClearSelection: () => void
  className?: string
}

function renderLogTone(tone: ToolDraft['runLogs'][number]['tone']) {
  switch (tone) {
    case 'success':
      return 'ready'
    case 'warning':
      return 'syncing'
    case 'danger':
      return 'failed'
    case 'info':
    default:
      return 'running'
  }
}

export function NodeInspector({
  selectedNode,
  toolDraft,
  onToolDraftChange,
  onNodeDraftChange,
  onSchemaModeChange,
  onSchemaFieldChange,
  onAddSchemaField,
  onRemoveSchemaField,
  onClearSelection,
  className,
}: NodeInspectorProps) {
  if (selectedNode) {
    return (
      <section className={cn('tool-inspector', className)}>
        <div className="tool-inspector__head">
          <div>
            <p className="tool-inspector__eyebrow">Node configuration</p>
            <h3 className="tool-inspector__title">{selectedNode.label}</h3>
          </div>
          <Button size="sm" variant="outline" onClick={onClearSelection}>
            Back to tool
          </Button>
        </div>

        <StatusBadge status={selectedNode.status} />

        <label className="editor-field">
          <span>Label</span>
          <Input
            value={selectedNode.label}
            onChange={(event) => onNodeDraftChange({ ...selectedNode, label: event.target.value })}
          />
        </label>

        <label className="editor-field">
          <span>Type</span>
          <Input
            value={selectedNode.kind}
            onChange={(event) => onNodeDraftChange({ ...selectedNode, kind: event.target.value })}
          />
        </label>

        <label className="editor-field">
          <span>Description</span>
          <Textarea
            value={selectedNode.description}
            onChange={(event) => onNodeDraftChange({ ...selectedNode, description: event.target.value })}
          />
        </label>

        <div className="tool-inspector__grid">
          <label className="editor-field">
            <span>Retries</span>
            <Input
              type="number"
              min={0}
              value={selectedNode.retries}
              onChange={(event) => onNodeDraftChange({ ...selectedNode, retries: Number(event.target.value) || 0 })}
            />
          </label>
          <label className="editor-field">
            <span>Timeout</span>
            <Input
              type="number"
              min={1}
              value={selectedNode.timeout}
              onChange={(event) => onNodeDraftChange({ ...selectedNode, timeout: Number(event.target.value) || 0 })}
            />
          </label>
        </div>

        <label className="editor-field">
          <span>Notes</span>
          <Textarea
            value={selectedNode.notes}
            onChange={(event) => onNodeDraftChange({ ...selectedNode, notes: event.target.value })}
          />
        </label>

        <div className="tool-inspector__footer">
          <span className="tool-inspector__state">{selectedNode.enabled ? 'Enabled' : 'Paused'}</span>
          <Button
            variant="secondary"
            onClick={() => onNodeDraftChange({ ...selectedNode, enabled: !selectedNode.enabled })}
          >
            {selectedNode.enabled ? 'Disable node' : 'Enable node'}
          </Button>
        </div>
      </section>
    )
  }

  return (
    <section className={cn('tool-inspector', className)}>
      <div className="tool-inspector__head">
        <div>
          <p className="tool-inspector__eyebrow">Tool configuration</p>
          <h3 className="tool-inspector__title">{toolDraft.name}</h3>
        </div>
        <StatusBadge status="ready" label="Tool" />
      </div>

      <label className="editor-field">
        <span>Name</span>
        <Input value={toolDraft.name} onChange={(event) => onToolDraftChange({ ...toolDraft, name: event.target.value })} />
      </label>

      <label className="editor-field">
        <span>Description</span>
        <Textarea
          value={toolDraft.description}
          onChange={(event) => onToolDraftChange({ ...toolDraft, description: event.target.value })}
        />
      </label>

      <div className="tool-inspector__schema-head">
        <div>
          <p className="tool-inspector__eyebrow">Input schema</p>
          <h4 className="tool-inspector__section-title">Easy mode or expert JSON</h4>
        </div>

        <div className="tool-inspector__mode-toggle" role="tablist" aria-label="Schema mode">
          <Button
            size="sm"
            variant={toolDraft.schemaMode === 'easy' ? 'default' : 'ghost'}
            aria-pressed={toolDraft.schemaMode === 'easy'}
            onClick={() => onSchemaModeChange('easy')}
          >
            Easy
          </Button>
          <Button
            size="sm"
            variant={toolDraft.schemaMode === 'expert' ? 'default' : 'ghost'}
            aria-pressed={toolDraft.schemaMode === 'expert'}
            onClick={() => onSchemaModeChange('expert')}
          >
            Expert JSON
          </Button>
        </div>
      </div>

      {toolDraft.schemaMode === 'easy' ? (
        <div className="tool-inspector__schema-list">
          {toolDraft.schemaFields.map((field) => (
            <article key={field.id} className="tool-schema-field">
              <div className="tool-schema-field__row">
                <label className="editor-field">
                  <span>Field name</span>
                  <Input
                    value={field.name}
                    onChange={(event) => onSchemaFieldChange(field.id, { name: event.target.value })}
                  />
                </label>
                <label className="editor-field">
                  <span>Type</span>
                  <Select
                    value={field.type}
                    onChange={(event) =>
                      onSchemaFieldChange(field.id, { type: event.target.value as ToolSchemaField['type'] })
                    }
                  >
                    <option value="string">String</option>
                    <option value="number">Number</option>
                    <option value="boolean">Boolean</option>
                    <option value="object">Object</option>
                    <option value="array">Array</option>
                  </Select>
                </label>
              </div>

              <label className="editor-field">
                <span>Description</span>
                <Input
                  value={field.description}
                  onChange={(event) => onSchemaFieldChange(field.id, { description: event.target.value })}
                />
              </label>

              <div className="tool-schema-field__footer">
                <label className="tool-schema-field__checkbox">
                  <input
                    type="checkbox"
                    checked={field.required}
                    onChange={(event) => onSchemaFieldChange(field.id, { required: event.target.checked })}
                  />
                  Required
                </label>
                <Button size="sm" variant="ghost" onClick={() => onRemoveSchemaField(field.id)}>
                  Remove
                </Button>
              </div>
            </article>
          ))}

          <Button variant="outline" onClick={onAddSchemaField}>
            Add field
          </Button>
        </div>
      ) : (
        <label className="editor-field">
          <span>JSON schema</span>
          <Textarea
            value={toolDraft.schemaJson}
            onChange={(event) => onToolDraftChange({ ...toolDraft, schemaJson: event.target.value })}
          />
        </label>
      )}

      <section className="tool-inspector__section">
        <div className="tool-inspector__schema-head">
          <div>
            <p className="tool-inspector__eyebrow">Run logs</p>
            <h4 className="tool-inspector__section-title">Recent execution activity</h4>
          </div>
        </div>

        <div className="tool-inspector__log-list">
          {toolDraft.runLogs.map((log) => (
            <article key={log.id} className="tool-inspector__log">
              <StatusBadge status={renderLogTone(log.tone)} label={log.time} />
              <p>{log.message}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="tool-inspector__section">
        <div className="tool-inspector__schema-head">
          <div>
            <p className="tool-inspector__eyebrow">Output</p>
            <h4 className="tool-inspector__section-title">Latest result</h4>
          </div>
        </div>
        <pre className="tool-inspector__output">{toolDraft.output || '{}'}</pre>
      </section>
    </section>
  )
}
