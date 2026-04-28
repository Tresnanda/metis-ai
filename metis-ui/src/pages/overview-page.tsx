import { ArrowRight, Bot, BookOpenText, Sparkles, Wrench } from "lucide-react"
import { useNavigate } from "react-router-dom"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { overviewMetrics } from "@/data/mock"
import { formatDateTime } from "@/lib/presenters"
import {
  useAgentsQuery,
  useKnowledgeBasesQuery,
  useRunsQuery,
} from "@/lib/api"
import { useMetisSession } from "@/lib/metis-session"
import { cn } from "@/lib/utils"

function StatusDot({ status }: { status: string }) {
  const color =
    status === "completed" || status === "succeeded"
      ? "bg-emerald-500"
      : status === "failed"
        ? "bg-red-500"
        : status === "running"
          ? "bg-[#0066ff]"
          : "bg-muted-foreground"
  return (
    <span className={cn("inline-block size-2 rounded-full", color)} />
  )
}

export function OverviewPage() {
  const { ready } = useMetisSession()
  const navigate = useNavigate()
  const agentsQuery = useAgentsQuery()
  const kbQuery = useKnowledgeBasesQuery()
  const runsQuery = useRunsQuery()
  const liveMetrics = ready && agentsQuery.data && kbQuery.data && runsQuery.data

  const runCount = runsQuery.data?.length ?? 0
  const successCount =
    runsQuery.data?.filter(
      (run) => run.status === "completed" || run.status === "succeeded"
    ).length ?? 0
  const successRate =
    runCount > 0
      ? `${((successCount / runCount) * 100).toFixed(1)}%`
      : overviewMetrics[0].value
  const kbCount = kbQuery.data?.length ?? 0
  const agentCount = agentsQuery.data?.length ?? 0
  const recentRuns = runsQuery.data?.slice(0, 5) ?? []
  const agents = agentsQuery.data?.slice(0, 4) ?? []

  const displayMetrics = liveMetrics
    ? [
        {
          label: "Run success",
          value: successRate,
          note: `${successCount}/${runCount} recent runs succeeded`,
        },
        {
          label: "Active agents",
          value: String(agentCount),
          note: "In this project",
        },
        {
          label: "Recent runs",
          value: String(runCount),
          note: "Latest runs",
        },
        {
          label: "Knowledge bases",
          value: String(kbCount),
          note: "Connected here",
        },
      ]
    : overviewMetrics.map((m) => ({
        label: m.label,
        value: m.value,
        note: m.note,
      }))

  return (
    <div className="flex flex-col gap-6">
      {/* Bento grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Hero — Project status */}
        <div className="metis-panel flex flex-col gap-6 p-6 lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="metis-kicker">Project Overview</div>
              <h1 className="metis-heading mt-1 text-3xl">
                {agentCount > 0
                  ? `${agentCount} active ${agentCount === 1 ? "agent" : "agents"}`
                  : "Welcome to Metis"}
              </h1>
            </div>
            <Badge
              variant="secondary"
              className={cn(
                "rounded-md border-0 px-2.5 py-1 text-xs font-medium",
                agentCount > 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {agentCount > 0 ? "Active" : "Setup needed"}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {displayMetrics.map((metric) => (
              <div
                key={metric.label}
                className="metis-panel-soft flex flex-col gap-2 p-4"
              >
                <div className="metis-kicker">{metric.label}</div>
                <div className="metis-stat">{metric.value}</div>
                <div className="text-xs text-muted-foreground">
                  {metric.note}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md bg-muted p-4">
              <div className="metis-kicker">Runs</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight">
                {runCount}
              </div>
            </div>
            <div className="rounded-md bg-muted p-4">
              <div className="metis-kicker">Completed</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight">
                {successCount}
              </div>
            </div>
            <div className="rounded-md bg-muted p-4">
              <div className="metis-kicker">Needs review</div>
              <div className="mt-1 text-2xl font-semibold tracking-tight">
                {Math.max(runCount - successCount, 0)}
              </div>
            </div>
          </div>
        </div>

        {/* Quick actions */}
        <div className="metis-panel flex flex-col gap-5 p-6">
          <div>
            <div className="metis-kicker">Quick actions</div>
            <h2 className="metis-heading mt-1 text-xl">Create</h2>
          </div>

          <div className="flex flex-col gap-2">
            {[
              {
                label: "Create Agent",
                icon: Bot,
                path: "/agents",
              },
              {
                label: "Create Tool",
                icon: Wrench,
                path: "/tools",
              },
              {
                label: "Ingest KB",
                icon: BookOpenText,
                path: "/knowledge-bases",
              },
            ].map((action) => (
              <Button
                key={action.label}
                variant="ghost"
                className="h-auto justify-between rounded-md border bg-muted px-3 py-3 hover:bg-muted/80"
                onClick={() => navigate(action.path)}
              >
                <span className="flex items-center gap-3 text-sm font-medium">
                  <span className="flex size-9 items-center justify-center rounded-md bg-background border">
                    <action.icon className="size-4 text-foreground" />
                  </span>
                  {action.label}
                </span>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Button>
            ))}
          </div>

          <div className="mt-auto rounded-md bg-muted p-4">
            <div className="flex items-center gap-3">
              <div className="flex size-9 items-center justify-center rounded-md bg-background border">
                <Sparkles className="size-4 text-foreground" />
              </div>
              <div>
                <div className="text-sm font-medium">Status</div>
                <div className="text-xs text-muted-foreground">
                  {agentCount > 0 || kbCount > 0 || runCount > 0
                    ? "Active"
                    : "-"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Agent cards */}
        <div className="metis-panel flex flex-col gap-4 p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="metis-kicker">Agents</div>
              <h2 className="metis-heading mt-1 text-xl">
                Active configurations
              </h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-[#0066ff] hover:text-[#0066ff]/80"
              onClick={() => navigate("/agents")}
            >
              View all
            </Button>
          </div>

          {agents.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {agents.map((agent) => (
                <div
                  key={agent.id}
                  className="flex flex-col gap-3 rounded-md border bg-muted p-4 transition-colors hover:bg-muted/80 cursor-pointer"
                  onClick={() => navigate(`/agents/${agent.id}`)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {agent.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {agent.model ?? "No model"}
                      </div>
                    </div>
                    <Badge
                      variant="secondary"
                      className={cn(
                        "shrink-0 rounded-md border-0 px-2 py-0.5 text-[10px] font-medium",
                        agent.published
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      )}
                    >
                      {agent.published ? "Published" : "Draft"}
                    </Badge>
                  </div>
                  <div className="mt-auto flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{(agent.tools ?? []).length} tools</span>
                    <span>·</span>
                    <span>
                      {(agent.knowledge_bases ?? []).length} KBs
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-dashed bg-muted py-10">
              <Bot className="size-8 text-muted-foreground/40" />
              <div className="text-sm text-muted-foreground">
                No agents yet.
              </div>
              <Button
                size="sm"
                className="rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
                onClick={() => navigate("/agents")}
              >
                Create your first agent
              </Button>
            </div>
          )}
        </div>

        {/* Recent runs */}
        <div className="metis-panel flex flex-col gap-4 p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="metis-kicker">Activity</div>
              <h2 className="metis-heading mt-1 text-xl">Recent runs</h2>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-[#0066ff] hover:text-[#0066ff]/80"
              onClick={() => navigate("/runs")}
            >
              View all
            </Button>
          </div>

          <div className="flex flex-col gap-2">
            {recentRuns.length > 0 ? (
              recentRuns.map((run) => (
                <div
                  key={run.id}
                  className="flex items-center gap-3 rounded-md border bg-muted p-3 cursor-pointer hover:bg-muted/80 transition-colors"
                  onClick={() => navigate(`/runs/${run.id}`)}
                >
                  <StatusDot status={run.status} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      Run {run.id.slice(0, 8)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {run.agent_id} · {formatDateTime(run.started_at)}
                    </div>
                  </div>
                  <Badge
                    variant="secondary"
                    className="shrink-0 rounded-md border-0 bg-background px-2 py-0.5 text-[10px] capitalize"
                  >
                    {run.status}
                  </Badge>
                </div>
              ))
            ) : (
              <div className="rounded-md border border-dashed bg-muted py-8 text-center text-sm text-muted-foreground">
                No runs yet.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
