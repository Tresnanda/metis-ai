import { useMemo, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { MessageSquareText, Search, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useConversationsQuery, useMetisApi } from "@/lib/api"
import { formatDateTime } from "@/lib/presenters"

export function ConversationsPage() {
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const conversationsQuery = useConversationsQuery()
  const [query, setQuery] = useState("")

  const deleteMutation = useMutation({
    mutationFn: (conversationId: string) =>
      api.conversations.remove(conversationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["metis", "conversations"],
      })
    },
  })

  const items = useMemo(
    () =>
      (conversationsQuery.data ?? []).filter((conversation) =>
        [conversation.conversation_id, conversation.agent_id]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [conversationsQuery.data, query]
  )

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="metis-kicker">Conversations</div>
        <h1 className="metis-heading text-3xl">Conversation history</h1>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by conversation or agent"
          className="h-10 rounded-md border bg-muted pl-10 shadow-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        {items.map((conversation) => (
          <div
            key={conversation.id}
            className="flex items-start justify-between gap-4 rounded-md border bg-background p-4"
          >
            <Link
              to={`/conversations/${encodeURIComponent(conversation.conversation_id)}`}
              className="min-w-0 flex-1"
            >
              <div className="truncate text-sm font-semibold">
                {conversation.conversation_id}
              </div>
              <div className="text-xs text-muted-foreground">
                {conversation.agent_id}
              </div>
              <div className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                Active{" "}
                {formatDateTime(
                  conversation.last_active_at ?? conversation.created_at
                )}
              </div>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-md text-destructive hover:bg-destructive/5"
              onClick={() => {
                if (
                  window.confirm(
                    "Delete this conversation from the project history?"
                  )
                ) {
                  deleteMutation.mutate(conversation.conversation_id)
                }
              }}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed bg-muted py-12">
            <MessageSquareText className="size-10 text-muted-foreground/40" />
            <div className="text-sm text-muted-foreground">
              {query
                ? "No conversations match the current search."
                : "No conversations yet."}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
