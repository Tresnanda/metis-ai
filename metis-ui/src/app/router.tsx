import { createBrowserRouter, Navigate } from "react-router-dom"

import { AuthPage, ProtectedAppShell } from "@/app/auth-gate"
import { AgentEditorPage } from "@/pages/agent-editor-page"
import { AgentsPage } from "@/pages/agents-page"
import { ConversationDetailPage } from "@/pages/conversation-detail-page"
import { ConversationsPage } from "@/pages/conversations-page"
import { KnowledgeBaseDetailPage } from "@/pages/knowledge-base-detail-page"
import { KnowledgeBasesPage } from "@/pages/knowledge-bases-page"
import { LandingPage } from "@/pages/landing-page"
import { OverviewPage } from "@/pages/overview-page"
import { PlaceholderPage } from "@/pages/placeholder-page"
import { ProjectsPage } from "@/pages/projects-page"
import { RunDetailPage } from "@/pages/run-detail-page"
import { RunsPage } from "@/pages/runs-page"
import { SettingsPage } from "@/pages/settings-page"
import { ToolEditorPage } from "@/pages/tool-editor-page"
import { ToolsPage } from "@/pages/tools-page"
import { OrganizationsPage } from "@/pages/organizations-page"

export const router = createBrowserRouter([
  {
    path: "/",
    element: <LandingPage />,
  },
  {
    path: "/auth",
    element: <AuthPage />,
  },
  {
    element: <ProtectedAppShell />,
    children: [
      { path: "/overview", element: <OverviewPage /> },
      {
        path: "/agents",
        children: [
          { index: true, element: <AgentsPage /> },
          { path: ":agentId", element: <AgentEditorPage /> },
        ],
      },
      {
        path: "/tools",
        children: [
          { index: true, element: <ToolsPage /> },
          { path: ":toolId", element: <ToolEditorPage /> },
        ],
      },
      {
        path: "/knowledge-bases",
        children: [
          { index: true, element: <KnowledgeBasesPage /> },
          { path: ":kbId", element: <KnowledgeBaseDetailPage /> },
        ],
      },
      {
        path: "/runs",
        children: [
          { index: true, element: <RunsPage /> },
          { path: ":runId", element: <RunDetailPage /> },
        ],
      },
      {
        path: "/conversations",
        children: [
          { index: true, element: <ConversationsPage /> },
          { path: ":conversationId", element: <ConversationDetailPage /> },
        ],
      },
      { path: "/project-settings", element: <ProjectsPage /> },
      { path: "/settings", element: <Navigate to="/project-settings" replace /> },
      { path: "/organizations", element: <OrganizationsPage /> },
      { path: "/projects", element: <SettingsPage /> },
      {
        path: "*",
        element: (
          <PlaceholderPage
            title="Page not found"
            description="This route does not exist in the current workspace."
          />
        ),
      },
    ],
  },
])
