import { useParams } from 'react-router-dom'
import { EditorLayout } from '../../app/layout/templates/EditorLayout'
import { Button } from '../../components/ui/button'
import { Input } from '../../components/ui/input'
import { Select } from '../../components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs'
import { StatusBadge } from '../../components/shared/StatusBadge'

export function AgentEditorPage() {
  const { agentId } = useParams()

  return (
    <EditorLayout
      title={`Agent ${agentId ?? ''}`.trim()}
      description="Shared editor template with a main workspace and right-side inspector."
      toolbar={
        <>
          <Button variant="outline">Discard</Button>
          <Button>Save changes</Button>
        </>
      }
      sidebar={
        <div className="editor-sidebar">
          <StatusBadge status="draft" label="Draft" />
          <p className="editor-sidebar__copy">
            This route now exercises the editor template and shared primitives.
          </p>
        </div>
      }
    >
      <Tabs defaultValue="configuration">
        <TabsList>
          <TabsTrigger value="configuration">Configuration</TabsTrigger>
          <TabsTrigger value="tools">Tools</TabsTrigger>
          <TabsTrigger value="test-chat">Test Chat</TabsTrigger>
        </TabsList>

        <TabsContent value="configuration">
          <div className="editor-form">
            <label className="editor-field">
              <span>Name</span>
              <Input defaultValue={`Agent ${agentId ?? ''}`.trim()} />
            </label>
            <label className="editor-field">
              <span>Behavior</span>
              <Input placeholder="Agent instructions" />
            </label>
            <label className="editor-field">
              <span>Mode</span>
              <Select defaultValue="standard">
                <option value="standard">Standard</option>
                <option value="strict">Strict</option>
              </Select>
            </label>
          </div>
        </TabsContent>

        <TabsContent value="tools">
          <p className="editor-empty-state">Attach tools to the agent here.</p>
        </TabsContent>

        <TabsContent value="test-chat">
          <p className="editor-empty-state">Send a test message here.</p>
        </TabsContent>
      </Tabs>
    </EditorLayout>
  )
}
