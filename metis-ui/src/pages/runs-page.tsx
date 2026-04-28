import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { Search } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { useRunsQuery } from "@/lib/api"
import {
  formatCompactNumber,
  formatCurrency,
  formatDateTime,
  summarizeValue,
} from "@/lib/presenters"
import { cn } from "@/lib/utils"

export function RunsPage() {
  const runsQuery = useRunsQuery()
  const [query, setQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState<
    "all" | "completed" | "failed" | "queued" | "running"
  >("all")

  const runs = runsQuery.data ?? []
  const filteredRuns = useMemo(
    () =>
      runs.filter((run) => {
        const matchesStatus =
          statusFilter === "all" ? true : run.status === statusFilter
        const haystack = [
          run.id,
          run.agent_id,
          run.conversation_id ?? "",
          summarizeValue(run.output),
        ]
          .join(" ")
          .toLowerCase()
        return matchesStatus && haystack.includes(query.toLowerCase())
      }),
    [query, runs, statusFilter]
  )

  const completedCount = runs.filter((run) => run.status === "completed").length
  const failedCount = runs.filter((run) => run.status === "failed").length

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="metis-kicker">Runs</div>
        <h1 className="metis-heading text-3xl">Execution history</h1>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by run, agent, conversation, or output"
            className="h-10 rounded-md border bg-muted pl-10 shadow-none"
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-md border bg-muted p-1">
          {(
            [
              ["all", "All"],
              ["completed", "Completed"],
              ["failed", "Failed"],
              ["running", "Running"],
              ["queued", "Queued"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setStatusFilter(value)}
              className={cn(
                "rounded px-3 py-1.5 text-xs font-medium transition-colors",
                statusFilter === value
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="flex flex-col gap-3">
          {filteredRuns.map((run) => (
            <Link
              key={run.id}
              to={`/runs/${run.id}`}
              className="flex flex-col gap-4 rounded-md border bg-background p-5 transition-all hover:border-[#0066ff]/30 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {run.id}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {run.agent_id}
                  </div>
                </div>
                <Badge
                  variant="secondary"
                  className={cn(
                    "shrink-0 rounded-sm border-0 px-2 py-0.5 text-[10px] font-medium capitalize",
                    run.status === "completed"
                      ? "bg-emerald-50 text-emerald-700"
                      : run.status === "failed"
                        ? "bg-red-50 text-red-700"
                        : run.status === "running"
                          ? "bg-[#0066ff]/5 text-[#0066ff]"
                          : "bg-muted text-muted-foreground"
                  )}
                >
                  {run.status}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-md bg-muted p-3">
                  <div className="metis-kicker">Started</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {formatDateTime(run.started_at)}
                  </div>
                </div>
                <div className="rounded-md bg-muted p-3">
                  <div className="metis-kicker">Trace steps</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {formatCompactNumber(run.trace?.length ?? 0)}
                  </div>
                </div>
                <div className="rounded-md bg-muted p-3">
                  <div className="metis-kicker">Cost</div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {formatCurrency(run.cost_usd)}
                  </div>
                </div>
              </div>
              <div className="text-xs leading-relaxed text-muted-foreground">
                {summarizeValue(run.output)}
              </div>
            </Link>
          ))}
          {filteredRuns.length === 0 ? (
            <div className="rounded-md border border-dashed bg-muted py-6 text-center text-sm text-muted-foreground">
              No runs match the current filter yet.
            </div>
          ) : null}
        </div>

        <div className="flex flex-col gap-3">
          <div className="metis-panel-soft p-4">
            <div className="metis-kicker">Overview</div>
            <div className="mt-1 text-xl font-semibold tracking-tight">
              {formatCompactNumber(runs.length)} runs
            </div>
          </div>
          <div className="metis-panel-soft p-4">
            <div className="metis-kicker">Completed</div>
            <div className="mt-1 text-xl font-semibold tracking-tight">
              {formatCompactNumber(completedCount)}
            </div>
          </div>
          <div className="metis-panel-soft p-4">
            <div className="metis-kicker">Failed</div>
            <div className="mt-1 text-xl font-semibold tracking-tight">
              {formatCompactNumber(failedCount)}
            </div>
          </div>
          <div className="metis-panel-soft p-4">
            <div className="metis-kicker">Next step</div>
            <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Open any run to inspect inputs, outputs, cost, trace steps, and
              the linked conversation when one exists.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
