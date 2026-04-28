import { createContext, useContext, useEffect, useMemo, useState } from "react"

import { getSupabaseClient } from "@/lib/supabase"

export type MetisSessionState = {
  baseUrl: string
  token: string
  projectId: string
}

export type MetisAuthMode = "none" | "jwt" | "project-api-key"

type MetisSessionContextValue = {
  session: MetisSessionState
  ready: boolean
  authenticated: boolean
  authMode: MetisAuthMode
  setSession: (next: MetisSessionState) => void
  clearSession: () => void
}

const STORAGE_KEY = "metis-ui-session"

function resolveDefaultBaseUrl() {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL
  }

  if (typeof window !== "undefined") {
    return window.location.origin
  }

  return "http://127.0.0.1:3010"
}

const defaultSession: MetisSessionState = {
  baseUrl: resolveDefaultBaseUrl(),
  token: import.meta.env.VITE_METIS_TOKEN ?? "",
  projectId: import.meta.env.VITE_METIS_PROJECT_ID ?? "",
}

function readStoredSession(): MetisSessionState {
  if (typeof window === "undefined") {
    return defaultSession
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultSession
    const parsed = JSON.parse(raw) as Partial<MetisSessionState>
    return {
      baseUrl: parsed.baseUrl || defaultSession.baseUrl,
      token: parsed.token || defaultSession.token,
      projectId: parsed.projectId || defaultSession.projectId,
    }
  } catch {
    return defaultSession
  }
}

const MetisSessionContext = createContext<MetisSessionContextValue | null>(null)

function resolveAuthMode(token: string): MetisAuthMode {
  const trimmed = token.trim()
  if (!trimmed) return "none"
  return trimmed.includes(":") ? "project-api-key" : "jwt"
}

export function MetisSessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSessionState] = useState<MetisSessionState>(() => readStoredSession())

  const setSession = (next: MetisSessionState) => {
    setSessionState(next)
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    }
  }

  const clearSession = () => {
    setSessionState(defaultSession)
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(STORAGE_KEY)
    }
    const supabase = getSupabaseClient()
    if (supabase) {
      void supabase.auth.signOut()
    }
  }

  useEffect(() => {
    const supabase = getSupabaseClient()
    if (!supabase) {
      return
    }

    const syncFromAccessToken = (accessToken?: string | null) => {
      setSessionState((current) => {
        const nextToken = accessToken ?? ""
        if (!nextToken && resolveAuthMode(current.token) === "project-api-key") {
          return current
        }
        if (current.token === nextToken) {
          return current
        }

        const next = { ...current, token: nextToken }
        if (typeof window !== "undefined") {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        }
        return next
      })
    }

    void supabase.auth.getSession().then(({ data }) => {
      syncFromAccessToken(data.session?.access_token)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, authSession) => {
      syncFromAccessToken(authSession?.access_token)
    })

    return () => subscription.unsubscribe()
  }, [])

  const value = useMemo<MetisSessionContextValue>(
    () => ({
      session,
      ready: Boolean(session.baseUrl.trim()),
      authenticated: resolveAuthMode(session.token) === "jwt",
      authMode: resolveAuthMode(session.token),
      setSession,
      clearSession,
    }),
    [session]
  )

  return <MetisSessionContext.Provider value={value}>{children}</MetisSessionContext.Provider>
}

export function useMetisSession() {
  const context = useContext(MetisSessionContext)
  if (!context) {
    throw new Error("useMetisSession must be used within MetisSessionProvider.")
  }

  return context
}
