import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '../PagePlaceholder'

export function RunDetailPage() {
  const { runId } = useParams()

  return (
    <PagePlaceholder
      title={`Run ${runId ?? ''}`.trim()}
      description="Placeholder for the run detail route."
    />
  )
}
