import {
  Navigate,
  RouterProvider,
  createBrowserRouter,
  createMemoryRouter,
  type RouteObject,
} from 'react-router-dom'
import { AppShell } from './layout/AppShell'
import { OverviewPage } from '../pages/OverviewPage'
import { AgentsPage } from '../pages/agents/AgentsPage'
import { AgentEditorPage } from '../pages/agents/AgentEditorPage'
import { ToolsPage } from '../pages/tools/ToolsPage'
import { ToolEditorPage } from '../pages/tools/ToolEditorPage'
import { KnowledgeBasesPage } from '../pages/kb/KnowledgeBasesPage'
import { KnowledgeBaseDetailPage } from '../pages/kb/KnowledgeBaseDetailPage'
import { RunsPage } from '../pages/runs/RunsPage'
import { RunDetailPage } from '../pages/runs/RunDetailPage'
import { ConversationsPage } from '../pages/conversations/ConversationsPage'
import { ConversationDetailPage } from '../pages/conversations/ConversationDetailPage'
import { SettingsPage } from '../pages/settings/SettingsPage'
import { OrganizationsPage } from '../pages/settings/OrganizationsPage'
import { ProjectsPage } from '../pages/settings/ProjectsPage'

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Navigate replace to="/overview" /> },
      { path: 'overview', element: <OverviewPage /> },
      {
        path: 'agents',
        children: [
          { index: true, element: <AgentsPage /> },
          { path: ':agentId', element: <AgentEditorPage /> },
        ],
      },
      {
        path: 'tools',
        children: [
          { index: true, element: <ToolsPage /> },
          { path: ':toolId', element: <ToolEditorPage /> },
        ],
      },
      {
        path: 'knowledge-bases',
        children: [
          { index: true, element: <KnowledgeBasesPage /> },
          { path: ':kbId', element: <KnowledgeBaseDetailPage /> },
        ],
      },
      {
        path: 'runs',
        children: [
          { index: true, element: <RunsPage /> },
          { path: ':runId', element: <RunDetailPage /> },
        ],
      },
      {
        path: 'conversations',
        children: [
          { index: true, element: <ConversationsPage /> },
          { path: ':conversationId', element: <ConversationDetailPage /> },
        ],
      },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'organizations', element: <OrganizationsPage /> },
      { path: 'projects', element: <ProjectsPage /> },
      { path: '*', element: <Navigate replace to="/overview" /> },
    ],
  },
]

export const appRouter = createBrowserRouter(appRoutes)

export function createAppRouter(initialEntries = ['/overview']) {
  return createMemoryRouter(appRoutes, { initialEntries })
}

export function AppRouter() {
  return <RouterProvider router={appRouter} />
}
