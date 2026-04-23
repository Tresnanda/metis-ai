import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '../PagePlaceholder'

export function ToolEditorPage() {
  const { toolId } = useParams()

  return (
    <PagePlaceholder
      title={`Tool ${toolId ?? ''}`.trim()}
      description="Placeholder for the tool detail and editor route."
    />
  )
}
