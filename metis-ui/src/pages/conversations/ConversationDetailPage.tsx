import { useParams } from 'react-router-dom'
import { InspectorLayout } from '../../app/layout/templates/InspectorLayout'
import { StatusBadge } from '../../components/shared/StatusBadge'
import { Button } from '../../components/ui/button'
import { formatTimestamp } from '../../lib/format'
import { findConversation } from '../../lib/workbench-data'

export function ConversationDetailPage() {
  const { conversationId } = useParams()
  const conversation = conversationId ? findConversation(conversationId) : undefined

  if (!conversation) {
    return (
      <InspectorLayout
        title={`Conversation ${conversationId ?? ''}`.trim()}
        description="Conversation not found."
      >
        <p className="detail-copy">This thread could not be found in the local demo dataset.</p>
      </InspectorLayout>
    )
  }

  return (
    <InspectorLayout
      title={conversation.title}
      description={conversation.summary}
      inspectorTitle="Conversation inspector"
      inspector={
        <div className="detail-stack">
          <StatusBadge status={conversation.status} />
          <div className="detail-meta">
            <span>Channel</span>
            <strong>{conversation.channel}</strong>
          </div>
          <div className="detail-meta">
            <span>Owner</span>
            <strong>{conversation.owner}</strong>
          </div>
          <div className="detail-meta">
            <span>Participants</span>
            <strong>{conversation.participantCount}</strong>
          </div>
          <div className="detail-actions">
            <Button variant="outline">Archive thread</Button>
            <Button>Reply</Button>
          </div>
        </div>
      }
    >
      <section className="detail-panel">
        <div className="detail-panel__header">
          <div>
            <p className="detail-panel__eyebrow">Message timeline</p>
            <h3 className="detail-panel__title">Conversation turns</h3>
          </div>
          <StatusBadge status={conversation.status} />
        </div>

        <div className="detail-timeline detail-timeline--conversation">
          {conversation.messages?.map((message) => (
            <article key={message.id} className="detail-message">
              <div className="detail-message__head">
                <StatusBadge
                  status={message.role === 'assistant' ? 'running' : message.role === 'user' ? 'open' : 'draft'}
                  label={message.role}
                />
                <span className="detail-message__time">{formatTimestamp(message.createdAt)}</span>
              </div>
              <p className="detail-copy">{message.content}</p>
            </article>
          ))}
        </div>

        <section className="detail-panel__subsection">
          <div className="detail-panel__header">
            <div>
              <p className="detail-panel__eyebrow">Last message</p>
              <h3 className="detail-panel__title">Thread summary</h3>
            </div>
          </div>
          <p className="detail-copy">{conversation.lastMessage}</p>
        </section>
      </section>
    </InspectorLayout>
  )
}
