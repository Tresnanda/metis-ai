import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Copy, TicketPlus, Trash2 } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useInvitesQuery, useMetisApi } from "@/lib/api"

export function OrganizationsPage() {
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const invitesQuery = useInvitesQuery()
  const [draft, setDraft] = useState({ max_uses: "", expires_in_days: "" })
  const [message, setMessage] = useState("")

  const createInviteMutation = useMutation({
    mutationFn: () =>
      api.invites.create({
        max_uses: Number(draft.max_uses) || 1,
        expires_in_days: Number(draft.expires_in_days) || 7,
      }),
    onSuccess: async (invite) => {
      setMessage(`Created invite ${invite.code}`)
      setDraft({ max_uses: "", expires_in_days: "" })
      await queryClient.invalidateQueries({ queryKey: ["metis", "invites"] })
    },
    onError: (error: Error) => setMessage(error.message),
  })

  const deleteInviteMutation = useMutation({
    mutationFn: api.invites.remove,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["metis", "invites"] })
    },
    onError: (error: Error) => setMessage(error.message),
  })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="metis-kicker">Organizations</div>
        <h1 className="metis-heading text-3xl">Invites</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <div className="metis-panel flex flex-col gap-4 p-5">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-md border bg-[#0066ff]/10">
              <TicketPlus className="size-4 text-[#0066ff]" />
            </div>
            <div className="text-sm font-medium">New invite</div>
          </div>
          <div className="grid gap-2">
            <div className="text-xs font-medium text-muted-foreground">
              Invite limit
            </div>
            <Input
              value={draft.max_uses}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  max_uses: event.target.value,
                }))
              }
              placeholder="Leave blank to allow one use"
              className="h-10 rounded-md"
            />
          </div>
          <div className="grid gap-2">
            <div className="text-xs font-medium text-muted-foreground">
              Invite expiry
            </div>
            <Input
              value={draft.expires_in_days}
              onChange={(event) =>
                setDraft((current) => ({
                  ...current,
                  expires_in_days: event.target.value,
                }))
              }
              placeholder="Leave blank to expire in seven days"
              className="h-10 rounded-md"
            />
          </div>
          <Button
            onClick={() => createInviteMutation.mutate()}
            className="h-9 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
          >
            Create invite
          </Button>
          {message ? (
            <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
              {message}
            </div>
          ) : null}
        </div>

        <div className="metis-panel flex flex-col gap-3 p-5">
          <div>
            <div className="metis-kicker">Existing invites</div>
            <h2 className="metis-heading mt-1 text-lg">
              Active codes and usage
            </h2>
          </div>
          {(invitesQuery.data ?? []).length === 0 ? (
            <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
              Empty
            </div>
          ) : null}
          {invitesQuery.data?.map((invite) => (
            <div
              key={invite.id}
              className="flex items-center justify-between gap-4 rounded-md border bg-background p-4"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold">{invite.code}</div>
                <div className="text-xs text-muted-foreground">
                  Used {invite.uses}/{invite.max_uses} · expires{" "}
                  {invite.expires_at ?? "never"}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-md"
                  onClick={() => navigator.clipboard.writeText(invite.code)}
                >
                  <Copy className="size-4" />
                </Button>
                <Badge
                  variant="secondary"
                  className="rounded-sm border-0 px-2 py-0.5 text-[10px]"
                >
                  {invite.created_at
                    ? new Date(invite.created_at).toLocaleDateString()
                    : "recent"}
                </Badge>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-md text-destructive hover:bg-destructive/5"
                  onClick={() => deleteInviteMutation.mutate(invite.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
