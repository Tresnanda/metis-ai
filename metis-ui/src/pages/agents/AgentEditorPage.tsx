import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '../PagePlaceholder'

export function AgentEditorPage() {
  const { agentId } = useParams()

  return (
    <PagePlaceholder
      title={`Agent ${agentId ?? ''}`.trim()}
      description="Placeholder for the agent detail and editor route."
    />
  )
}
