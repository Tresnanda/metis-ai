import { useState } from "react"
import { Link } from "react-router-dom"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { BookOpenText, Plus } from "lucide-react"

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
import { useKnowledgeBasesQuery, useMetisApi } from "@/lib/api"

export function KnowledgeBasesPage() {
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const kbQuery = useKnowledgeBasesQuery()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState({ name: "", description: "" })
  const createMutation = useMutation({
    mutationFn: () => api.kb.create(draft),
    onSuccess: async () => {
      setOpen(false)
      setDraft({ name: "", description: "" })
      await queryClient.invalidateQueries({ queryKey: ["metis", "kb"] })
    },
  })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="metis-kicker">Knowledge Bases</div>
          <h1 className="metis-heading text-3xl">Knowledge bases</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Reusable knowledge collections for this project.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="h-9 rounded-md bg-[#0066ff] px-4 text-white hover:bg-[#0066ff]/90">
              <Plus className="size-4 mr-1.5" />
              Create KB
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-xl rounded-lg">
            <DialogHeader>
              <DialogTitle>Create knowledge base</DialogTitle>
              <DialogDescription>
                Start with a simple named collection and ingest content after
                creation.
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
                placeholder="Knowledge base name"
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
                placeholder="Short description"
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
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="metis-panel flex flex-col gap-4 p-6">
          {(kbQuery.data ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12">
              <BookOpenText className="size-10 text-muted-foreground/40" />
              <div className="text-sm text-muted-foreground">
                Add a knowledge base to store retrieval-ready project content
                for your agents.
              </div>
            </div>
          ) : null}
          {(kbQuery.data ?? []).map((kb) => (
            <Link
              key={kb.id}
              to={`/knowledge-bases/${kb.id}`}
              className="flex items-center justify-between gap-4 rounded-md border bg-background p-4 transition-all hover:border-[#0066ff]/30 hover:shadow-sm"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold">{kb.name}</div>
                <div className="text-xs text-muted-foreground">
                  {kb.description || "No description added yet."}
                  {kb.embedding_model ? ` · ${kb.embedding_model}` : ""}
                </div>
              </div>
              <Badge
                variant="secondary"
                className="shrink-0 rounded-sm border-0 bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700"
              >
                Ready
              </Badge>
            </Link>
          ))}
        </div>

        <div className="metis-panel flex flex-col gap-3 p-6">
          <div>
            <div className="metis-kicker">How they are used</div>
            <h2 className="metis-heading mt-1 text-xl">
              Reusable across agents
            </h2>
          </div>
          {[
            kbQuery.data?.length
              ? `${kbQuery.data.length} knowledge base${kbQuery.data.length === 1 ? "" : "s"} available in this project.`
              : "No knowledge bases have been created in this project yet.",
            "Agents can attach one or more knowledge bases and enable retrieval when they need project context.",
            "Open a knowledge base to ingest text, URLs, or files and inspect the documents already stored inside it.",
          ].map((item) => (
            <div
              key={item}
              className="rounded-md bg-muted p-4 text-sm text-muted-foreground"
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
