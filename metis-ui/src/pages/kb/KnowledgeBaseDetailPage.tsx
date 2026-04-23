import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '../PagePlaceholder'

export function KnowledgeBaseDetailPage() {
  const { kbId } = useParams()

  return (
    <PagePlaceholder
      title={`Knowledge Base ${kbId ?? ''}`.trim()}
      description="Placeholder for the knowledge base detail route."
    />
  )
}
