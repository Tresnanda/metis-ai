import { render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { MemoryRouter, Route, Routes } from "react-router-dom"
import { describe, expect, it } from "vitest"

import { AppProviders } from "@/app/providers"
import { AppShell } from "@/components/layout/app-shell"
import { AgentsPage } from "@/pages/agents-page"
import { ConversationsPage } from "@/pages/conversations-page"
import { KnowledgeBasesPage } from "@/pages/knowledge-bases-page"
import { OrganizationsPage } from "@/pages/organizations-page"
import { OverviewPage } from "@/pages/overview-page"
import { PlaceholderPage } from "@/pages/placeholder-page"
import { ProjectsPage } from "@/pages/projects-page"
import { RunsPage } from "@/pages/runs-page"
import { SettingsPage } from "@/pages/settings-page"
import { ToolsPage } from "@/pages/tools-page"

function renderPage(ui: ReactNode) {
  window.localStorage.setItem(
    "metis-ui-session",
    JSON.stringify({
      baseUrl: "http://127.0.0.1:4173",
      token: "",
      projectId: "project-1",
    }),
  )

  return render(
    <AppProviders>
      <MemoryRouter>{ui}</MemoryRouter>
    </AppProviders>,
  )
}

function renderShell(path: string) {
  window.localStorage.setItem(
    "metis-ui-session",
    JSON.stringify({
      baseUrl: "http://127.0.0.1:4173",
      token: "",
      projectId: "project-1",
    }),
  )

  return render(
    <AppProviders>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<AppShell />}>
            <Route path="project-settings" element={<div>Project settings page</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AppProviders>,
  )
}

function expectNoBannedCopy() {
  const bannedPatterns = [
    /supabase/i,
    /\bjwt\b/i,
    /developer/i,
    /dev bypass/i,
    /design fallback/i,
    /mock/i,
    /placeholder/i,
    /not available yet/i,
    /published-agent style/i,
  ]

  for (const pattern of bannedPatterns) {
    expect(screen.queryByText(pattern)).not.toBeInTheDocument()
  }
}

describe("product copy audit", () => {
  it("uses project settings language instead of generic settings", () => {
    renderShell("/project-settings")

    expect(screen.queryByText(/^settings$/i)).not.toBeInTheDocument()
    expect(screen.getAllByText(/project settings/i).length).toBeGreaterThan(0)
  })

  it("removes mock and dev-flavored language from primary pages", () => {
    const pages = [
      <OverviewPage key="overview" />,
      <AgentsPage key="agents" />,
      <ToolsPage key="tools" />,
      <KnowledgeBasesPage key="kb" />,
      <RunsPage key="runs" />,
      <ConversationsPage key="conversations" />,
      <OrganizationsPage key="organizations" />,
      <ProjectsPage key="project-settings" />,
      <SettingsPage key="projects" />,
      <PlaceholderPage key="placeholder" title="Page not found" description="This route does not exist in the current workspace." />,
    ]

    for (const page of pages) {
      const { unmount } = renderPage(page)
      expectNoBannedCopy()
      unmount()
    }
  })
})
