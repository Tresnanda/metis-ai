import { type FormEvent, useState } from "react"
import { Navigate, useLocation } from "react-router-dom"
import { LoaderCircle, LockKeyhole, Sparkles } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AppShell } from "@/components/layout/app-shell"
import { useMetisSession } from "@/lib/metis-session"
import { getSupabaseClient, hasSupabaseAuthConfig } from "@/lib/supabase"

export function ProtectedAppShell() {
  const { authenticated } = useMetisSession()
  const location = useLocation()

  if (!authenticated) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />
  }

  return <AppShell />
}

export function AuthPage() {
  const { authenticated, authMode, session, setSession } = useMetisSession()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? "/overview"
  const supabase = getSupabaseClient()
  const authReady = hasSupabaseAuthConfig()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  if (authenticated) {
    return <Navigate to={from} replace />
  }

  const handlePasswordSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) return

    setPending(true)
    setError("")
    setMessage("")

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (signInError) {
      setError(signInError.message)
      setPending(false)
      return
    }

    setSession({
      ...session,
      token: data.session?.access_token ?? "",
    })
    setPending(false)
  }

  const handleMagicLink = async () => {
    if (!supabase || !email.trim()) {
      return
    }

    setPending(true)
    setError("")
    setMessage("")

    const { error: otpError } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: window.location.origin,
      },
    })

    if (otpError) {
      setError(otpError.message)
      setPending(false)
      return
    }

    setMessage("Check your inbox for the sign-in link.")
    setPending(false)
  }

  return (
    <div className="min-h-svh bg-background px-4 py-6 md:px-6">
      <div className="mx-auto flex min-h-[calc(100svh-3rem)] max-w-5xl items-center">
        <div className="metis-panel w-full rounded-lg">
          <div className="flex flex-col gap-5 px-8 pt-8 md:px-10 md:pt-10">
            <div className="flex items-center gap-3">
              <div className="flex size-10 items-center justify-center rounded-md bg-[#0066ff]">
                <Sparkles className="size-5 text-white" />
              </div>
              <div>
                <div className="metis-kicker">Metis</div>
                <div className="metis-heading text-3xl">Sign in</div>
              </div>
            </div>
          </div>

          <div className="grid gap-6 px-8 pb-8 pt-4 md:px-10 md:pb-10 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="flex min-h-[22rem] flex-col rounded-lg border bg-muted p-6 md:p-7">
              <div className="space-y-5">
                <div className="flex size-10 items-center justify-center rounded-md border bg-background">
                  <LockKeyhole className="size-5" />
                </div>
                <div className="space-y-2">
                  <div className="metis-heading text-2xl leading-tight">Access your workspace.</div>
                  <p className="max-w-md text-sm leading-7 text-muted-foreground">
                    Sign in to continue.
                  </p>
                </div>
              </div>
              <div className="mt-auto">
                {authMode === "project-api-key" ? (
                <div className="rounded-md border bg-background px-4 py-3 text-sm text-muted-foreground">
                  Use a user account for the app.
                </div>
                ) : null}
              </div>
            </div>

            <div className="rounded-lg border bg-muted p-6 md:p-7">
              <div className="mb-5">
                <div className="metis-heading text-xl">Sign in</div>
              </div>

              <form className="grid gap-3" onSubmit={handlePasswordSignIn}>
                <Input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email"
                  className="h-10 rounded-md border bg-background shadow-none"
                  disabled={!authReady || pending}
                />
                <Input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Password"
                  className="h-10 rounded-md border bg-background shadow-none"
                  disabled={!authReady || pending}
                />

                <Button
                  type="submit"
                  className="mt-2 h-10 rounded-md bg-[#0066ff] text-white hover:bg-[#0066ff]/90"
                  disabled={!authReady || pending || !email.trim() || !password.trim()}
                >
                  {pending ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  Continue
                </Button>
              </form>

              <Button
                type="button"
                variant="outline"
                className="mt-3 h-10 w-full rounded-md"
                onClick={handleMagicLink}
                disabled={!authReady || pending || !email.trim()}
              >
                Email sign-in link
              </Button>

              {message ? (
                <div className="mt-4 text-sm text-muted-foreground">{message}</div>
              ) : null}
              {error ? (
                <div className="mt-4 text-sm text-destructive">{error}</div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
