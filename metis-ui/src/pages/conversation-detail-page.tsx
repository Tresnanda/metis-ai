import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useParams } from "react-router-dom"
import { Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useConversationMessagesQuery, useMetisApi } from "@/lib/api"
import { formatDateTime } from "@/lib/presenters"
import { cn } from "@/lib/utils"

export function ConversationDetailPage() {
  const { conversationId = "" } = useParams()
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const messagesQuery = useConversationMessagesQuery(conversationId)
  const relatedRunsQuery = useQuery({
    queryKey: ["metis", "runs", "conversation", conversationId, api.session],
    enabled: Boolean(conversationId),
    queryFn: () => api.runs.list({ conversationId, limit: 20 }),
  })

  const deleteMutation = useMutation({
    mutationFn: () => api.conversations.remove(conversationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["metis", "conversations"],
      })
    },
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="metis-kicker">Conversation</div>
          <h1 className="metis-heading mt-1 text-xl break-all">
            {conversationId}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" className="h-9 rounded-md px-3">
            <Link to="/conversations">Back</Link>
          </Button>
          <Button
            variant="ghost"
            className="h-9 rounded-md px-3 text-destructive hover:bg-destructive/5"
            onClick={() => {
              if (
                window.confirm(
                  "Delete this conversation from the project history?"
                )
              ) {
                deleteMutation.mutate()
              }
            }}
          >
            <Trash2 className="size-4 mr-1.5" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="metis-panel flex flex-col gap-3 p-5">
          <div>
            <div className="metis-kicker">Messages</div>
            <h2 className="metis-heading mt-1 text-lg">
              {messagesQuery.data?.length ?? 0} messages
            </h2>
          </div>
          {messagesQuery.data?.map((message) => (
            <div
              key={message.id}
              className={cn(
                "rounded-md p-4",
                message.role === "assistant"
                  ? "bg-muted"
                  : "bg-[#0066ff]/5"
              )}
            >
              <div className="metis-kicker">{message.role}</div>
              <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                {message.content}
              </div>
              <div className="mt-3 text-[11px] text-muted-foreground">
                {formatDateTime(message.created_at)}
              </div>
            </div>
          ))}
          {(messagesQuery.data ?? []).length === 0 && (
            <div className="rounded-md border border-dashed bg-muted py-6 text-center text-sm text-muted-foreground">
              No messages yet.
            </div>
          )}
        </div>

        <div className="metis-panel flex flex-col gap-3 p-5">
          <div>
            <div className="metis-kicker">Related runs</div>
            <h2 className="metis-heading mt-1 text-lg">
              {relatedRunsQuery.data?.length ?? 0} linked runs
            </h2>
          </div>
          {(relatedRunsQuery.data ?? []).map((run) => (
            <Link
              key={run.id}
              to={`/runs/${run.id}`}
              className="flex flex-col gap-1 rounded-md border bg-background p-3 transition-all hover:bg-muted"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="truncate text-sm font-medium">{run.id}</div>
                <div className="text-[11px] text-muted-foreground capitalize">
                  {run.status}
                </div>
              </div>
              <div className="text-[11px] text-muted-foreground">
                {formatDateTime(run.started_at)}
              </div>
            </Link>
          ))}
          {(relatedRunsQuery.data ?? []).length === 0 && (
            <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
              No runs are linked to this conversation yet.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
