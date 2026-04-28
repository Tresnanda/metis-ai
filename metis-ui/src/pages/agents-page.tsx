import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Bot, Plus, Search } from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useAgentsQuery, useMetisApi } from "@/lib/api"
import { useMetisSession } from "@/lib/metis-session"
import { cn } from "@/lib/utils"

export function AgentsPage() {
  const api = useMetisApi()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { ready } = useMetisSession()
  const agentsQuery = useAgentsQuery()
  const [query, setQuery] = useState("")
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all")
  const [draft, setDraft] = useState({
    name: "",
    instructions: "",
    model: "gpt-5.4",
  })

  const createMutation = useMutation({
    mutationFn: () =>
      api.agents.create({
        name: draft.name,
        instructions: draft.instructions,
        model: draft.model,
        params_schema: {},
        temperature: 0.2,
        max_iterations: 8,
        action_behaviour: "always-ask",
        output_schema: null,
        output_mode: "text",
        memory_config: {
          compaction_threshold: 12,
          recent_window: 18,
          summary_model: "anthropic/claude-haiku-4-5",
          kb_retrieval_enabled: false,
        },
        published: false,
      }),
    onSuccess: async (created) => {
      setOpen(false)
      setDraft({ name: "", instructions: "", model: "gpt-5.4" })
      await queryClient.invalidateQueries({ queryKey: ["metis", "agents"] })
      navigate(`/agents/${created.id}`)
    },
  })

  const liveAgents = agentsQuery.data?.map((agent) => ({
    id: agent.id,
    name: agent.name || "Untitled agent",
    summary: agent.instructions || "No description yet.",
    status: agent.published ? "Published" : "Draft",
    model: agent.model || "Unspecified",
    tools: (agent.tools ?? []).length,
    updatedAt: agent.updated_at
      ? new Date(agent.updated_at).toLocaleString()
      : "Unknown",
  }))

  const filtered = useMemo(() => {
    const list = (liveAgents ?? []).filter((agent) =>
      [agent.name, agent.summary, agent.model]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase())
    )
    if (filter === "published") return list.filter((a) => a.status === "Published")
    if (filter === "draft") return list.filter((a) => a.status !== "Published")
    return list
  }, [liveAgents, query, filter])

  const publishedCount =
    (liveAgents ?? []).filter((agent) => agent.status === "Published").length
  const draftCount =
    (liveAgents ?? []).filter((agent) => agent.status !== "Published").length

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="metis-kicker">Agents</div>
          <h1 className="metis-heading text-3xl">Agents</h1>
          {ready && agentsQuery.error ? (
            <p className="mt-2 text-sm text-destructive">
              Could not load agents: {agentsQuery.error.message}
            </p>
          ) : null}
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="h-10 rounded-md bg-[#0066ff] px-4 text-white hover:bg-[#0066ff]/90">
              <Plus className="size-4 mr-1.5" />
              Create Agent
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl rounded-lg">
            <DialogHeader>
              <DialogTitle>Create agent</DialogTitle>
              <DialogDescription>
                Start with a non-technical draft and refine it in the editor.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3">
              <Input
                value={draft.name}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, name: event.target.value }))
                }
                placeholder="Agent name"
                className="h-10 rounded-md"
              />
              <Input
                value={draft.model}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, model: event.target.value }))
                }
                placeholder="Model"
                className="h-10 rounded-md"
              />
              <Textarea
                value={draft.instructions}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    instructions: event.target.value,
                  }))
                }
                placeholder="What should this agent do?"
                className="min-h-32 rounded-md"
              />
            </div>
            <DialogFooter>
              <Button
                onClick={() => createMutation.mutate()}
                className="rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
              >
                Create
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search + filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search agents, models, attached tools"
            className="h-10 rounded-md border bg-muted pl-10 shadow-none"
          />
        </div>
        <div className="flex gap-1 rounded-md border bg-muted p-1">
          {(
            [
              { key: "all", label: `All ${liveAgents?.length ?? 0}` },
              { key: "published", label: `Published ${publishedCount}` },
              { key: "draft", label: `Draft ${draftCount}` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              onClick={() => setFilter(item.key)}
              className={cn(
                "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                filter === item.key
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Agent grid */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-dashed bg-muted py-16">
          <Bot className="size-10 text-muted-foreground/40" />
          <div className="text-sm text-muted-foreground">
            {query
              ? "No agents match your search."
              : "Create the first agent in this project."}
          </div>
          <Button
            variant="outline"
            className="rounded-md"
            onClick={() => setOpen(true)}
          >
            <Plus className="size-4 mr-1.5" />
            Create Agent
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filtered.map((agent) => (
            <Link
              key={agent.id}
              to={`/agents/${agent.id}`}
              className="group flex flex-col gap-4 rounded-lg border bg-background p-5 transition-all hover:border-[#0066ff]/30 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">
                      {agent.name}
                    </span>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "shrink-0 rounded-sm border-0 px-2 py-0.5 text-[10px] font-medium",
                        agent.status === "Published"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      )}
                    >
                      {agent.status}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                    {agent.summary}
                  </p>
                </div>
              </div>

              <div className="mt-auto grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                <div className="rounded-md bg-muted px-2 py-1.5">
                  <div className="metis-kicker mb-0.5">Model</div>
                  <div className="truncate font-medium text-foreground">
                    {agent.model}
                  </div>
                </div>
                <div className="rounded-md bg-muted px-2 py-1.5">
                  <div className="metis-kicker mb-0.5">Tools</div>
                  <div className="font-medium text-foreground">
                    {agent.tools}
                  </div>
                </div>
                <div className="rounded-md bg-muted px-2 py-1.5">
                  <div className="metis-kicker mb-0.5">Updated</div>
                  <div className="truncate font-medium text-foreground">
                    {agent.updatedAt}
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
