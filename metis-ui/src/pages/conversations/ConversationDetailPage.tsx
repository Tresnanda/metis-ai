import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '../PagePlaceholder'

export function ConversationDetailPage() {
  const { conversationId } = useParams()

  return (
    <PagePlaceholder
      title={`Conversation ${conversationId ?? ''}`.trim()}
      description="Placeholder for the conversation detail route."
    />
  )
}
