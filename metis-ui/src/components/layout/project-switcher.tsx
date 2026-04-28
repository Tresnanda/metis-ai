import { useEffect, useMemo } from "react"
import { FolderKanban } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useMeProjectsQuery } from "@/lib/api"
import { useMetisSession } from "@/lib/metis-session"

export function ProjectSwitcher() {
  const { session, setSession } = useMetisSession()
  const projectsQuery = useMeProjectsQuery()
  const projects = projectsQuery.data ?? []

  const activeProject = useMemo(
    () => projects.find((project) => project.id === session.projectId) ?? projects[0] ?? null,
    [projects, session.projectId],
  )

  useEffect(() => {
    if (!activeProject) return
    if (session.projectId === activeProject.id) return

    setSession({ ...session, projectId: activeProject.id })
  }, [activeProject, session, setSession])

  if (projects.length === 0) {
    return (
      <div className="hidden min-w-[220px] flex-col gap-1 rounded-2xl border bg-[var(--panel-soft)] px-4 py-2 lg:flex">
        <div className="metis-kicker">Current project</div>
        <div className="text-sm font-medium text-[var(--ink-soft)]">
          {session.projectId || "No project selected"}
        </div>
      </div>
    )
  }

  return (
    <div className="hidden min-w-[240px] flex-col gap-1 lg:flex">
      <div className="metis-kicker px-1">Current project</div>
      <Select
        value={activeProject?.id}
        onValueChange={(projectId) => setSession({ ...session, projectId })}
      >
        <SelectTrigger className="h-11 w-full rounded-2xl border-0 bg-[var(--panel-soft)] px-4 shadow-none">
          <div className="flex items-center gap-2">
            <FolderKanban className="size-4 text-muted-foreground" />
            <SelectValue placeholder="Select project" />
          </div>
        </SelectTrigger>
        <SelectContent className="rounded-2xl">
          {projects.map((project) => (
            <SelectItem key={project.id} value={project.id}>
              {project.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
