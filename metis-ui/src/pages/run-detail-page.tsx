import { Link, useParams } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { useRunQuery } from "@/lib/api"
import {
  formatCompactNumber,
  formatCurrency,
  formatDateTime,
  prettifyJson,
  summarizeValue,
} from "@/lib/presenters"

export function RunDetailPage() {
  const { runId = "" } = useParams()
  const runQuery = useRunQuery(runId)
  const run = runQuery.data

  if (!run) {
    return (
      <div className="metis-panel p-6">
        <div className="text-sm text-muted-foreground">Loading run…</div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="metis-kicker">Run Detail</div>
          <h1 className="metis-heading mt-1 text-2xl">{run.id}</h1>
        </div>
        <Button asChild variant="outline" className="h-9 rounded-md px-3">
          <Link to="/runs">Back</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="flex flex-col gap-3">
          {[
            ["Agent", run.agent_id],
            ["Status", run.status],
            ["Conversation", run.conversation_id ?? "None"],
            ["Started", formatDateTime(run.started_at)],
            ["Completed", formatDateTime(run.completed_at)],
            ["Cost", formatCurrency(run.cost_usd)],
            ["Input tokens", formatCompactNumber(run.input_tokens)],
            ["Output tokens", formatCompactNumber(run.output_tokens)],
            ["Cached input", formatCompactNumber(run.cached_input_tokens)],
          ].map(([label, value]) => (
            <div key={label} className="metis-panel-soft p-4">
              <div className="metis-kicker">{label}</div>
              <div className="mt-1 break-all text-sm text-muted-foreground">
                {value}
              </div>
            </div>
          ))}

          <div className="metis-panel-soft p-4">
            <div className="metis-kicker">Input summary</div>
            <div className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {summarizeValue(run.input)}
            </div>
          </div>

          <div className="metis-panel-soft p-4">
            <div className="metis-kicker">Final output</div>
            <div className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {summarizeValue(run.output)}
            </div>
            <pre className="mt-3 overflow-auto rounded-md bg-muted p-4 text-[11px] leading-relaxed text-muted-foreground">
              {prettifyJson(run.output)}
            </pre>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="metis-panel flex flex-col gap-3 p-5">
            <div>
              <div className="metis-kicker">Trace</div>
              <h2 className="metis-heading mt-1 text-lg">
                {run.trace?.length ?? 0} steps
              </h2>
            </div>
            {(run.trace ?? []).map((entry, index) => (
              <div key={`${entry.step_name}-${index}`} className="rounded-md border bg-background p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium">
                      {entry.step_name || `Step ${index + 1}`}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {entry.step_type}
                    </div>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {entry.duration_ms ?? 0} ms
                  </div>
                </div>
                <div className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {summarizeValue(entry.output)}
                </div>
                <pre className="mt-2 overflow-auto rounded-md bg-muted p-3 text-[11px] leading-relaxed text-muted-foreground">
                  {prettifyJson(entry.output)}
                </pre>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
