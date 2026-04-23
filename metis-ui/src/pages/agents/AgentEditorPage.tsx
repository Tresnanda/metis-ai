import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { EditorLayout } from '../../app/layout/templates/EditorLayout'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Select } from '../../components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs'
import { Textarea } from '../../components/ui/textarea'
import { formatTimestamp } from '../../lib/format'
import { findAgent } from '../../lib/workbench-data'
import { useUnsavedChangesGuard } from '../../lib/use-unsaved-changes-guard'

export function AgentEditorPage() {
  const { agentId } = useParams()
  const agent = agentId ? findAgent(agentId) : undefined

  const initialState = useMemo(
    () => ({
      name: agent?.name ?? `Agent ${agentId ?? ''}`.trim(),
      description: agent?.description ?? '',
      instructions: agent?.instructions ?? '',
      mode: 'standard',
      testMessage: 'Can you help me triage this issue?',
      toolIds: agent?.toolIds ?? [],
    }),
    [agent, agentId],
  )

  const [draft, setDraft] = useState(initialState)
  const [savedDraft, setSavedDraft] = useState(initialState)
  const [publishedAt, setPublishedAt] = useState(agent?.lastPublishedAt ?? '')

  useEffect(() => {
    setDraft(initialState)
    setSavedDraft(initialState)
    setPublishedAt(agent?.lastPublishedAt ?? '')
  }, [agent?.lastPublishedAt, initialState])

  const dirty = JSON.stringify(draft) !== JSON.stringify(savedDraft)

  useUnsavedChangesGuard({
    when: dirty,
    message: 'You have unsaved agent changes. Leave this editor?',
  })

  function handleSave() {
    setSavedDraft(draft)
  }

  function handlePublish() {
    setSavedDraft(draft)
    setPublishedAt(new Date().toISOString())
  }

  return (
    <EditorLayout
      title={draft.name}
      description="Full-page agent editor with configuration, tool bindings, test chat, and usage data."
      toolbar={
        <>
          <Button variant="outline" onClick={() => setDraft(savedDraft)} disabled={!dirty}>
            Discard
          </Button>
          <Button variant="outline" onClick={handleSave} disabled={!dirty}>
            Save draft
          </Button>
          <Button onClick={handlePublish} disabled={!dirty}>
            Publish
          </Button>
        </>
      }
      sidebar={
        <div className="editor-sidebar">
          <StatusBadge status={dirty ? 'draft' : 'ready'} label={dirty ? 'Unsaved draft' : 'Saved'} />
          <div className="detail-meta">
            <span>Agent ID</span>
            <strong>{agent?.id ?? agentId}</strong>
          </div>
          <div className="detail-meta">
            <span>Published</span>
            <strong>{publishedAt ? formatTimestamp(publishedAt) : 'Not published yet'}</strong>
          </div>
          <p className="editor-sidebar__copy">
            Save updates the local draft snapshot. Publish finalizes the current configuration.
          </p>
        </div>
      }
    >
      <Tabs defaultValue="configuration">
        <TabsList>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
          <TabsTrigger value="tools">Tools</TabsTrigger>
          <TabsTrigger value="test-chat">Test Chat</TabsTrigger>
          <TabsTrigger value="usage">Usage</TabsTrigger>
        </TabsList>

        <TabsContent value="configuration">
          <div className="editor-form">
            <label className="editor-field">
              <span>Name</span>
              <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label className="editor-field">
              <span>Description</span>
              <Input
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </label>
            <label className="editor-field">
              <span>Instructions</span>
              <Textarea
                value={draft.instructions}
                onChange={(event) => setDraft({ ...draft, instructions: event.target.value })}
                placeholder="Agent instructions"
              />
            </label>
            <label className="editor-field">
              <span>Mode</span>
              <Select value={draft.mode} onChange={(event) => setDraft({ ...draft, mode: event.target.value })}>
                <option value="standard">Standard</option>
                <option value="strict">Strict</option>
              </Select>
            </label>
          </div>
        </TabsContent>

        <TabsContent value="tools">
          <div className="editor-card-stack">
            <p className="editor-empty-state">Attach tools to the agent here.</p>
            <div className="editor-chip-list">
              {draft.toolIds.map((toolId) => (
                <span key={toolId} className="editor-chip">
                  {toolId}
                </span>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="test-chat">
          <div className="editor-card-stack">
            <label className="editor-field">
              <span>Prompt</span>
              <Textarea
                value={draft.testMessage}
                onChange={(event) => setDraft({ ...draft, testMessage: event.target.value })}
                placeholder="Send a test message"
              />
            </label>
            <Button variant="secondary">Run test chat</Button>
          </div>
        </TabsContent>

        <TabsContent value="usage">
          <div className="usage-grid">
            <article className="usage-card surface">
              <p className="usage-card__eyebrow">Lifetime</p>
              <strong className="usage-card__value">{agent?.usageCount.toLocaleString() ?? '0'}</strong>
              <span className="usage-card__copy">Messages processed</span>
            </article>
            <article className="usage-card surface">
              <p className="usage-card__eyebrow">Success rate</p>
              <strong className="usage-card__value">{agent?.successRate ?? '0%'}</strong>
              <span className="usage-card__copy">Based on recent runs</span>
            </article>
            <article className="usage-card surface">
              <p className="usage-card__eyebrow">Tools</p>
              <strong className="usage-card__value">{agent?.toolIds.length ?? 0}</strong>
              <span className="usage-card__copy">Attached integrations</span>
            </article>
          </div>
        </TabsContent>
      </Tabs>
    </EditorLayout>
  )
}
