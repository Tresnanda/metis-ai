import { useMemo, useState } from "react"
import { CheckCircle2, KeyRound, Link2, Save, ShieldCheck } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useMetisSession, type MetisSessionState } from "@/lib/metis-session"

function resolveDraftMode(token: string) {
  const trimmed = token.trim()
  if (!trimmed) return "none" as const
  return trimmed.includes(":") ? ("project-api-key" as const) : ("jwt" as const)
}

async function testHealth(baseUrl: string) {
  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/health`)
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}.`)
  }
}

export function ConnectionCard() {
  const { session, ready, authenticated, authMode, setSession } = useMetisSession()
  const [draft, setDraft] = useState(session)
  const [status, setStatus] = useState("")
  const [saving, setSaving] = useState(false)
  const draftMode = useMemo(() => resolveDraftMode(draft.token), [draft.token])

  const saveDraft = async () => {
    setSaving(true)
    try {
      await testHealth(draft.baseUrl)
      setSession(draft)
      setStatus("Connection saved. Health check passed.")
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not reach the Metis API."
      setStatus(message)
    } finally {
      setSaving(false)
    }
  }

  const updateDraft = (next: Partial<MetisSessionState>) => {
    setDraft((current) => ({ ...current, ...next }))
  }

  return (
    <Card className="metis-panel rounded-[2rem] border-0">
      <CardHeader className="pb-3">
        <div className="metis-kicker">Advanced</div>
        <CardTitle className="metis-heading text-2xl">Local workspace override</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 p-6 pt-1">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className={`metis-panel-soft flex gap-3 p-4 ${draftMode === "jwt" ? "border-[rgba(92,117,124,0.22)] bg-white/82" : ""}`}>
            <div className="flex size-10 items-center justify-center rounded-2xl border bg-[var(--cloud-blue)]/72">
              <ShieldCheck className="size-4 text-[var(--primary-foreground)]" />
            </div>
            <div className="text-sm leading-6 text-[var(--ink-soft)]">
              <div className="font-medium">User session</div>
              Use a signed-in workspace value when you need this local app to mirror an authenticated Metis session.
            </div>
          </div>
          <div className={`metis-panel-soft flex gap-3 p-4 ${draftMode === "project-api-key" ? "border-[rgba(92,117,124,0.22)] bg-white/82" : ""}`}>
            <div className="flex size-10 items-center justify-center rounded-2xl border bg-[var(--cloud-apricot)]/72">
              <KeyRound className="size-4 text-[var(--primary-foreground)]" />
            </div>
            <div className="text-sm leading-6 text-[var(--ink-soft)]">
              <div className="font-medium">Project API key</div>
              Use a project access key only when you want to check how published agent access behaves outside the main app.
            </div>
          </div>
        </div>

        <Input
          value={draft.baseUrl}
          onChange={(event) => updateDraft({ baseUrl: event.target.value })}
          placeholder="Metis URL"
          className="h-11 rounded-2xl border-0 bg-[var(--panel-soft)] shadow-none"
        />
        <Input
          value={draft.token}
          onChange={(event) => updateDraft({ token: event.target.value })}
          placeholder="Paste a user session or project access key"
          className="h-11 rounded-2xl border-0 bg-[var(--panel-soft)] shadow-none"
        />
        {draftMode !== "project-api-key" ? (
          <Input
            value={draft.projectId}
            onChange={(event) => updateDraft({ projectId: event.target.value })}
            placeholder="Project ID"
            className="h-11 rounded-2xl border-0 bg-[var(--panel-soft)] shadow-none"
          />
        ) : null}

        <div className="grid gap-3 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="rounded-2xl bg-white/55 px-4 py-3 text-sm text-[var(--ink-soft)]">
            {status ||
              (authenticated
                ? authMode === "jwt"
                  ? "Using a signed-in session for project requests."
                  : "Using a project access key for external access checks."
                : ready
                  ? "Metis is reachable from this workspace."
                  : "Enter the Metis URL to continue.")}
          </div>
          <Button
            onClick={() => void saveDraft()}
            disabled={saving || !draft.baseUrl.trim()}
            className="h-11 rounded-2xl border-0 bg-[var(--cloud-blue)] px-5 text-[var(--primary-foreground)]"
          >
            {status.startsWith("Connection saved") ? <CheckCircle2 className="size-4" /> : <Save className="size-4" />}
            {saving ? "Checking…" : "Save override"}
          </Button>
        </div>

        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link2 className="size-4" />
          Current mode: {authMode === "none" ? "workspace default" : authMode.replace("-", " ")}
        </div>
      </CardContent>
    </Card>
  )
}
