import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { FolderOpenDot, ShieldCheck } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useMeProjectsQuery, useMetisApi } from "@/lib/api"
import { useMetisSession } from "@/lib/metis-session"
import { cn } from "@/lib/utils"

export function SettingsPage() {
  const api = useMetisApi()
  const queryClient = useQueryClient()
  const { session, setSession } = useMetisSession()
  const projectsQuery = useMeProjectsQuery()
  const [setupDraft, setSetupDraft] = useState({
    org_name: "",
    project_name: "",
  })
  const [message, setMessage] = useState("")

  const setupMutation = useMutation({
    mutationFn: api.me.setup,
    onSuccess: async (project) => {
      setSession({ ...session, projectId: project.id })
      setMessage(`Created project "${project.name}" and selected it.`)
      await queryClient.invalidateQueries({
        queryKey: ["metis", "me-projects"],
      })
    },
    onError: (error: Error) => setMessage(error.message),
  })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="metis-kicker">Projects</div>
        <h1 className="metis-heading text-3xl">Project picker</h1>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="metis-panel flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-md border bg-[#0066ff]/10">
                <FolderOpenDot className="size-4 text-[#0066ff]" />
              </div>
              <div>
                <div className="text-sm font-medium">Create workspace</div>
                <div className="text-xs text-muted-foreground">
                  Create your first organization and project.
                </div>
              </div>
            </div>
            <Input
              value={setupDraft.org_name}
              onChange={(event) =>
                setSetupDraft((current) => ({
                  ...current,
                  org_name: event.target.value,
                }))
              }
              placeholder="Organization name"
              className="h-10 rounded-md"
            />
            <Input
              value={setupDraft.project_name}
              onChange={(event) =>
                setSetupDraft((current) => ({
                  ...current,
                  project_name: event.target.value,
                }))
              }
              placeholder="Project name"
              className="h-10 rounded-md"
            />
            <Button
              onClick={() => setupMutation.mutate(setupDraft)}
              className="h-9 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
              disabled={setupMutation.isPending || !session.token.trim()}
            >
              Create workspace
            </Button>
          </div>

          <div className="metis-panel flex flex-col gap-3 p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-md border bg-muted">
                <ShieldCheck className="size-4" />
              </div>
              <div>
                <div className="text-sm font-medium">Access</div>
                <div className="text-xs text-muted-foreground">
                  Switch between any project you can access.
                </div>
              </div>
            </div>
            <div className="rounded-md bg-muted p-4 text-xs text-muted-foreground">
              Your current project sets the active workspace.
            </div>
          </div>
        </div>

        <div className="metis-panel flex flex-col gap-3 p-5">
          <div>
            <div className="metis-kicker">Available projects</div>
            <h2 className="metis-heading mt-1 text-lg">Projects</h2>
          </div>
          {!session.token.trim() ? (
            <div className="rounded-md border border-dashed bg-muted py-4 text-center text-sm text-muted-foreground">
              Sign in to load projects.
            </div>
          ) : null}

          {projectsQuery.data?.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() =>
                setSession({ ...session, projectId: project.id })
              }
              className={cn(
                "flex items-center justify-between gap-3 rounded-md border p-4 text-left transition-all",
                session.projectId === project.id
                  ? "border-[#0066ff]/30 bg-[#0066ff]/[0.02]"
                  : "bg-background hover:bg-muted"
              )}
            >
              <div>
                <div className="text-sm font-medium">{project.name}</div>
                <div className="text-[11px] text-muted-foreground">
                  {project.id}
                </div>
              </div>
              {session.projectId === project.id ? (
                <Badge
                  variant="secondary"
                  className="rounded-sm border-0 bg-emerald-50 px-2 py-0.5 text-[10px] text-emerald-700"
                >
                  Selected
                </Badge>
              ) : null}
            </button>
          ))}

          {message ? (
            <div className="flex items-start gap-3 rounded-md bg-muted p-4">
              <div className="text-xs text-muted-foreground">{message}</div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
