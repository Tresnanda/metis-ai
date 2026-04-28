import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Play, Plus, Wrench } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useMetisApi, useToolRunsQuery, useToolsQuery } from "@/lib/api"
import { formatDateTime, summarizeValue } from "@/lib/presenters"
import { cn } from "@/lib/utils"

export function ToolsPage() {
  const navigate = useNavigate()
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const toolsQuery = useToolsQuery()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({ name: "", description: "" })
  const [selectedId, setSelectedId] = useState("")

  const selectedTool =
    (toolsQuery.data ?? []).find((tool) => tool.id === selectedId) ??
    toolsQuery.data?.[0]
  const toolRunsQuery = useToolRunsQuery({
    toolId: selectedTool?.id,
    limit: 5,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      api.tools.create({
        name: draft.name,
        description: draft.description,
        input_schema: { type: "object", properties: {} },
        output_schema: { type: "object", properties: {} },
        steps: [],
      }),
    onSuccess: async (created) => {
      setOpen(false)
      setDraft({ name: "", description: "" })
      setSelectedId(created.id)
      await queryClient.invalidateQueries({ queryKey: ["metis", "tools"] })
      navigate(`/tools/${created.id}`)
    },
  })

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="metis-kicker">Tools Builder</div>
          <h1 className="metis-heading text-3xl">Project tools</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Reusable tools for this project.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="h-9 rounded-md bg-[#0066ff] px-4 text-white hover:bg-[#0066ff]/90">
                <Plus className="size-4 mr-1.5" />
                Create Tool
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl rounded-lg">
              <DialogHeader>
                <DialogTitle>Create tool</DialogTitle>
                <DialogDescription>
                  Start with a plain-language tool and expand it in the builder.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <Input
                  value={draft.name}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  placeholder="Tool name"
                  className="h-10 rounded-md"
                />
                <Textarea
                  value={draft.description}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  placeholder="What should this tool do?"
                  className="min-h-24 rounded-md"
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
          {selectedTool ? (
            <Button
              asChild
              variant="outline"
              className="h-9 rounded-md px-4"
            >
              <Link to={`/tools/${selectedTool.id}`}>
                <Play className="size-4 mr-1.5" />
                Open editor
              </Link>
            </Button>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.35fr_0.65fr]">
        {/* Selected tool detail */}
        <div className="metis-panel flex flex-col gap-5 p-6">
          {selectedTool ? (
            <>
              <div>
                <div className="metis-kicker">Selected tool</div>
                <h2 className="metis-heading mt-1 text-xl">
                  {selectedTool.name}
                </h2>
              </div>
              <div className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
                {selectedTool.description || "No description."}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-md bg-muted p-4">
                  <div className="metis-kicker">Steps</div>
                  <div className="mt-1 text-2xl font-semibold tracking-tight">
                    {selectedTool.steps.length}
                  </div>
                </div>
                <div className="rounded-md bg-muted p-4">
                  <div className="metis-kicker">Latest runs</div>
                  <div className="mt-1 text-2xl font-semibold tracking-tight">
                    {toolRunsQuery.data?.length ?? 0}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <div className="metis-kicker">Workflow outline</div>
                {(selectedTool.steps ?? []).length > 0 ? (
                  selectedTool.steps.map((step, index) => (
                    <div
                      key={`${step.name}-${index}`}
                      className="rounded-md border bg-background p-3"
                    >
                      <div className="text-sm font-medium">{step.name}</div>
                      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        {step.type.replaceAll("_", " ")}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
                    No steps yet.
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 py-12">
              <Wrench className="size-10 text-muted-foreground/40" />
              <div className="text-sm text-muted-foreground">
                No tools yet. Create your first tool to get started.
              </div>
            </div>
          )}
        </div>

        {/* Sidebar: tools list + runs */}
        <div className="flex flex-col gap-4">
          <div className="metis-panel flex flex-col gap-3 p-5">
            <div>
              <div className="metis-kicker">Tools</div>
              <h2 className="metis-heading mt-1 text-lg">
                In this project
              </h2>
            </div>
            {(toolsQuery.data ?? []).length === 0 ? (
              <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
                No tools yet.
              </div>
            ) : null}
            {(toolsQuery.data ?? []).map((tool) => (
              <button
                key={tool.id}
                type="button"
                onClick={() => setSelectedId(tool.id)}
                className={cn(
                  "flex flex-col gap-1 rounded-md border p-3 text-left transition-all",
                  selectedTool?.id === tool.id
                    ? "border-[#0066ff]/30 bg-[#0066ff]/[0.02] shadow-sm"
                    : "bg-background hover:bg-muted"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate text-sm font-medium">
                    {tool.name}
                  </div>
                  <Badge
                    variant="secondary"
                    className="shrink-0 rounded-sm border-0 px-2 py-0.5 text-[10px]"
                  >
                    {tool.steps.length} steps
                  </Badge>
                </div>
                <div className="line-clamp-2 text-xs text-muted-foreground">
                  {tool.description || "No description."}
                </div>
              </button>
            ))}
          </div>

          <div className="metis-panel flex flex-col gap-3 p-5">
            <div>
              <div className="metis-kicker">Recent runs</div>
              <h2 className="metis-heading mt-1 text-lg">
                {selectedTool?.name || "Select a tool"}
              </h2>
            </div>
            {(toolRunsQuery.data ?? []).map((run) => (
              <div
                key={run.id}
                className="flex items-start gap-3 rounded-md border bg-background p-3"
              >
                <Badge
                  variant="secondary"
                  className="mt-0.5 shrink-0 rounded-sm border-0 px-2 py-0.5 text-[10px] capitalize"
                >
                  {run.status}
                </Badge>
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted-foreground">
                    {summarizeValue(run.output || run.error || run.input)}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground/70">
                    {formatDateTime(run.started_at)}
                  </div>
                </div>
              </div>
            ))}

            {(toolRunsQuery.data ?? []).length === 0 && (
              <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
                No runs yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
