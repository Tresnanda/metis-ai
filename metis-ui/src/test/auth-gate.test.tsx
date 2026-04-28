import { render, screen } from "@testing-library/react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { AuthPage, ProtectedAppShell } from "@/app/auth-gate"
import { AppProviders } from "@/app/providers"

function renderProtectedRoute(path: string, token: string) {
  window.localStorage.setItem(
    "metis-ui-session",
    JSON.stringify({
      baseUrl: "http://127.0.0.1:4173",
      token,
      projectId: "project-1",
    }),
  )

  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/" element={<ProtectedAppShell />}>
            <Route path="overview" element={<div>Overview</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  )
}

describe("auth gate", () => {
  it("blocks workspace routes when no user session exists", () => {
    renderProtectedRoute("/overview", "")

    expect(screen.getAllByText(/^sign in$/i).length).toBeGreaterThan(0)
    expect(screen.queryByText(/^overview$/i)).not.toBeInTheDocument()
  })

  it("rejects project api keys for app access", () => {
    renderProtectedRoute("/overview", "project-1:secret-key")

    expect(screen.getByText(/use a user account for the app/i)).toBeInTheDocument()
    expect(screen.queryByText(/^overview$/i)).not.toBeInTheDocument()
  })
})
