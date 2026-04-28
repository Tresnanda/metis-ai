# Metis Product Model Alignment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove mock/dev-flavored writing from every visible page, align the app with the real organization/project product model, and add a shell-level project picker.

**Architecture:** Keep the current Vite + React app structure, but shift the visible product language to organization/project boundaries. Reuse the existing session and `/api/v1/me/projects` query plumbing, add a focused shell project switcher, and replace route-by-route fallback/demo copy with honest product copy and empty states.

**Tech Stack:** React 19, React Router 7, TanStack Query, shadcn/ui, Tailwind 4, TypeScript, Docker Compose, Vitest + React Testing Library (to be reintroduced for copy regression checks)

---

## File Structure

### Existing files to modify

- `metis-ui/package.json`
- `metis-ui/src/app/router.tsx`
- `metis-ui/src/components/layout/app-shell.tsx`
- `metis-ui/src/components/connection-card.tsx`
- `metis-ui/src/data/mock.ts`
- `metis-ui/src/lib/metis-session.tsx`
- `metis-ui/src/pages/overview-page.tsx`
- `metis-ui/src/pages/agents-page.tsx`
- `metis-ui/src/pages/agent-editor-page.tsx`
- `metis-ui/src/pages/tools-page.tsx`
- `metis-ui/src/pages/tool-editor-page.tsx`
- `metis-ui/src/pages/knowledge-bases-page.tsx`
- `metis-ui/src/pages/knowledge-base-detail-page.tsx`
- `metis-ui/src/pages/runs-page.tsx`
- `metis-ui/src/pages/run-detail-page.tsx`
- `metis-ui/src/pages/conversations-page.tsx`
- `metis-ui/src/pages/conversation-detail-page.tsx`
- `metis-ui/src/pages/organizations-page.tsx`
- `metis-ui/src/pages/projects-page.tsx`
- `metis-ui/src/pages/settings-page.tsx`
- `metis-ui/src/pages/placeholder-page.tsx`
- `docker-compose.yml`

### New files to create

- `metis-ui/src/components/layout/project-switcher.tsx`
- `metis-ui/src/test/setup.ts`
- `metis-ui/src/test/product-language.test.tsx`
- `metis-ui/vitest.config.ts`

### Responsibility split

- `app-shell.tsx` owns shell framing, active context display, and project switcher placement
- `project-switcher.tsx` owns project selection UI only
- `settings-page.tsx` becomes project settings, including a quarantined local override utility
- `projects-page.tsx` becomes optional project administration or a redirect surface
- `organizations-page.tsx` becomes org membership/invite/explanation
- page files own their own product wording and honest empty states
- `mock.ts` retains only non-misleading structural defaults (nav items, canvas seed nodes), not demo narration
- `product-language.test.tsx` blocks regressions for banned dev/mock phrases on key routes

### Task 1: Restore a Minimal Frontend Test Harness

**Files:**
- Modify: `metis-ui/package.json`
- Create: `metis-ui/vitest.config.ts`
- Create: `metis-ui/src/test/setup.ts`
- Create: `metis-ui/src/test/product-language.test.tsx`

- [ ] **Step 1: Write the failing regression test**

```tsx
import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"

import { OverviewPage } from "@/pages/overview-page"

describe("product copy audit", () => {
  it("does not render dev-flavored overview copy", () => {
    render(
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>
    )

    expect(screen.queryByText(/supabase/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/jwt/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/developer/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/published-agent/i)).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test -- product-language`

Expected: FAIL because the current overview and settings-related copy still includes banned product-language leaks.

- [ ] **Step 3: Add the test tooling**

```json
{
  "scripts": {
    "test": "vitest run"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.7.0",
    "@testing-library/react": "^16.3.0",
    "jsdom": "^26.1.0",
    "vitest": "^3.2.4"
  }
}
```

```ts
// metis-ui/vitest.config.ts
import path from "node:path"
import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
```

```ts
// metis-ui/src/test/setup.ts
import "@testing-library/jest-dom"
```

- [ ] **Step 4: Re-run the test harness**

Run: `npm run test -- product-language`

Expected: FAIL on banned strings, proving the copy audit test is catching the current leaks.

- [ ] **Step 5: Commit**

```bash
git add metis-ui/package.json metis-ui/package-lock.json metis-ui/vitest.config.ts metis-ui/src/test/setup.ts metis-ui/src/test/product-language.test.tsx
git commit -m "test: add product language regression harness"
```

### Task 2: Add Project Switching and Product-Accurate Navigation

**Files:**
- Create: `metis-ui/src/components/layout/project-switcher.tsx`
- Modify: `metis-ui/src/components/layout/app-shell.tsx`
- Modify: `metis-ui/src/app/router.tsx`
- Modify: `metis-ui/src/data/mock.ts`
- Modify: `metis-ui/src/lib/metis-session.tsx`
- Test: `metis-ui/src/test/product-language.test.tsx`

- [ ] **Step 1: Extend the failing test for shell/nav language**

```tsx
it("uses project settings language instead of generic settings", async () => {
  render(
    <MemoryRouter initialEntries={["/project-settings"]}>
      <AppShell />
    </MemoryRouter>
  )

  expect(screen.queryByText(/^settings$/i)).not.toBeInTheDocument()
  expect(screen.getByText(/project settings/i)).toBeInTheDocument()
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- product-language`

Expected: FAIL because the shell still renders `Settings` and has no project switcher.

- [ ] **Step 3: Implement the shell project switcher and route rename**

```tsx
// metis-ui/src/components/layout/project-switcher.tsx
import { useMemo } from "react"
import { Check, ChevronDown, FolderKanban } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useMeProjectsQuery } from "@/lib/api"
import { useMetisSession } from "@/lib/metis-session"

export function ProjectSwitcher() {
  const { session, setSession } = useMetisSession()
  const projectsQuery = useMeProjectsQuery()

  const projects = projectsQuery.data ?? []
  const activeProject = useMemo(
    () => projects.find((project) => project.id === session.projectId) ?? projects[0],
    [projects, session.projectId]
  )

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-11 rounded-2xl border bg-[var(--panel-soft)] px-4">
          <FolderKanban className="size-4" />
          <span>{activeProject?.name ?? "Select project"}</span>
          <ChevronDown className="size-4 opacity-70" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 rounded-2xl">
        {projects.map((project) => (
          <DropdownMenuItem
            key={project.id}
            onClick={() => setSession({ ...session, projectId: project.id })}
            className="rounded-xl"
          >
            <span className="flex-1">{project.name}</span>
            {project.id === activeProject?.id ? <Check className="size-4" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
```

```ts
// metis-ui/src/data/mock.ts
export const secondaryNav: NavItem[] = [
  { label: "Project Settings", path: "/project-settings", icon: Settings2 },
  { label: "Organizations", path: "/organizations", icon: Building2 },
]
```

```tsx
// metis-ui/src/app/router.tsx
{ path: "project-settings", element: <SettingsPage /> },
{ path: "settings", element: <Navigate to="/project-settings" replace /> },
```

- [ ] **Step 4: Re-run the focused test**

Run: `npm run test -- product-language`

Expected: PASS for the nav/route assertions, with any remaining failures isolated to page copy.

- [ ] **Step 5: Commit**

```bash
git add metis-ui/src/components/layout/project-switcher.tsx metis-ui/src/components/layout/app-shell.tsx metis-ui/src/app/router.tsx metis-ui/src/data/mock.ts metis-ui/src/lib/metis-session.tsx metis-ui/src/test/product-language.test.tsx
git commit -m "feat: add project switcher and align shell navigation"
```

### Task 3: Reframe Project Settings and Organizations Around the Real Product Model

**Files:**
- Modify: `metis-ui/src/pages/settings-page.tsx`
- Modify: `metis-ui/src/pages/projects-page.tsx`
- Modify: `metis-ui/src/pages/organizations-page.tsx`
- Modify: `metis-ui/src/components/connection-card.tsx`
- Test: `metis-ui/src/test/product-language.test.tsx`

- [ ] **Step 1: Add failing tests for banned settings copy**

```tsx
it("does not describe project settings as JWT bootstrap", () => {
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>
  )

  expect(screen.queryByText(/jwt/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/bootstrap/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/dev bypass/i)).not.toBeInTheDocument()
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- product-language`

Expected: FAIL because `Settings`, `Projects`, and `ConnectionCard` still contain developer/session-specific wording.

- [ ] **Step 3: Rewrite org/project configuration surfaces**

```tsx
// settings-page.tsx headings
<div className="metis-kicker">Project configuration</div>
<CardTitle className="metis-heading text-2xl">Secrets, providers, and access for this project</CardTitle>
```

```tsx
// organizations-page.tsx guidance
<div className="text-sm text-muted-foreground">
  Every user starts with one free organization. Paid organizations can invite collaborators and run multiple projects.
</div>
```

```tsx
// connection-card.tsx framing
<div className="metis-kicker">Advanced</div>
<CardTitle className="metis-heading text-2xl">Local workspace override</CardTitle>
```

```tsx
// projects-page.tsx framing
<div className="metis-kicker">Project administration</div>
<CardTitle className="metis-heading text-2xl">Manage reusable configuration for the active project</CardTitle>
```

- [ ] **Step 4: Re-run the settings/org copy test**

Run: `npm run test -- product-language`

Expected: PASS for banned settings/dev copy, with any remaining failures limited to overview and operational pages.

- [ ] **Step 5: Commit**

```bash
git add metis-ui/src/pages/settings-page.tsx metis-ui/src/pages/projects-page.tsx metis-ui/src/pages/organizations-page.tsx metis-ui/src/components/connection-card.tsx metis-ui/src/test/product-language.test.tsx
git commit -m "feat: align project and organization settings copy"
```

### Task 4: Replace Synthetic Overview Narration With Honest Project States

**Files:**
- Modify: `metis-ui/src/pages/overview-page.tsx`
- Modify: `metis-ui/src/data/mock.ts`
- Test: `metis-ui/src/test/product-language.test.tsx`

- [ ] **Step 1: Add failing overview assertions for synthetic copy**

```tsx
it("does not render synthetic overview narration", () => {
  render(
    <MemoryRouter>
      <OverviewPage />
    </MemoryRouter>
  )

  expect(screen.queryByText(/calm visibility/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/run rhythm/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/latest snapshot/i)).not.toBeInTheDocument()
  expect(screen.queryByText(/workspace is reachable and ready for sign-in/i)).not.toBeInTheDocument()
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test -- product-language`

Expected: FAIL because the current overview still uses synthetic KPI/dashboard language and auth-state narration.

- [ ] **Step 3: Replace overview fallback content with truthful project framing**

```tsx
// overview-page.tsx headline
<h1 className="metis-heading max-w-2xl text-4xl">
  See what is active in this project and where work needs attention.
</h1>
```

```tsx
// overview-page.tsx empty-state note
const recentRunsNote =
  runCount > 0 ? `${runCount} recent runs in this project` : "No runs yet in this project"
```

```ts
// data/mock.ts
export const overviewMetrics = [
  { label: "Agents", value: "0", note: "No agents created yet", accent: "var(--cloud-blue)" },
  { label: "Tools", value: "0", note: "No reusable tools yet", accent: "var(--cloud-sage)" },
  { label: "Knowledge Bases", value: "0", note: "No knowledge bases connected yet", accent: "var(--cloud-apricot)" },
  { label: "Runs", value: "0", note: "No runs recorded yet", accent: "var(--cloud-blush)" },
]
```

- [ ] **Step 4: Re-run the overview test**

Run: `npm run test -- product-language`

Expected: PASS for overview-specific banned phrases.

- [ ] **Step 5: Commit**

```bash
git add metis-ui/src/pages/overview-page.tsx metis-ui/src/data/mock.ts metis-ui/src/test/product-language.test.tsx
git commit -m "feat: replace overview mock narration with product states"
```

### Task 5: Audit Every Operational Page for Mock and Dev-Flavored Language

**Files:**
- Modify: `metis-ui/src/pages/agents-page.tsx`
- Modify: `metis-ui/src/pages/agent-editor-page.tsx`
- Modify: `metis-ui/src/pages/tools-page.tsx`
- Modify: `metis-ui/src/pages/tool-editor-page.tsx`
- Modify: `metis-ui/src/pages/knowledge-bases-page.tsx`
- Modify: `metis-ui/src/pages/knowledge-base-detail-page.tsx`
- Modify: `metis-ui/src/pages/runs-page.tsx`
- Modify: `metis-ui/src/pages/run-detail-page.tsx`
- Modify: `metis-ui/src/pages/conversations-page.tsx`
- Modify: `metis-ui/src/pages/conversation-detail-page.tsx`
- Modify: `metis-ui/src/pages/placeholder-page.tsx`
- Modify: `metis-ui/src/data/mock.ts`
- Test: `metis-ui/src/test/product-language.test.tsx`

- [ ] **Step 1: Expand the regression test to cover all major routes**

```tsx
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
```

- [ ] **Step 2: Run the expanded route audit**

Run: `npm run test -- product-language`

Expected: FAIL across multiple route renders until every page is rewritten.

- [ ] **Step 3: Rewrite route-by-route copy and honest empty states**

```tsx
// agents-page.tsx empty state
<div className="text-sm text-muted-foreground">
  Create the first agent in this project to start attaching tools and knowledge bases.
</div>
```

```tsx
// tools-page.tsx empty state
<div className="text-sm text-muted-foreground">
  Tools are reusable project assets. Create one here, then attach it to any agent that needs it.
</div>
```

```tsx
// knowledge-bases-page.tsx empty state
<div className="text-sm text-muted-foreground">
  Add a knowledge base to store retrieval-ready project content for your agents.
</div>
```

```tsx
// placeholder-page.tsx fallback
<PlaceholderPage
  title="Page not found"
  description="This route does not exist in the current workspace."
/>
```

- [ ] **Step 4: Re-run the full product-language suite**

Run: `npm run test -- product-language`

Expected: PASS across overview, shell, settings, and all audited operational routes.

- [ ] **Step 5: Commit**

```bash
git add metis-ui/src/pages/agents-page.tsx metis-ui/src/pages/agent-editor-page.tsx metis-ui/src/pages/tools-page.tsx metis-ui/src/pages/tool-editor-page.tsx metis-ui/src/pages/knowledge-bases-page.tsx metis-ui/src/pages/knowledge-base-detail-page.tsx metis-ui/src/pages/runs-page.tsx metis-ui/src/pages/run-detail-page.tsx metis-ui/src/pages/conversations-page.tsx metis-ui/src/pages/conversation-detail-page.tsx metis-ui/src/pages/placeholder-page.tsx metis-ui/src/data/mock.ts metis-ui/src/test/product-language.test.tsx
git commit -m "feat: audit product language across operational pages"
```

### Task 6: Verify the Cleaned App in Build and Docker

**Files:**
- Modify: `docker-compose.yml` (only if verification requires a route/path adjustment)
- Test: existing frontend and Docker entrypoints

- [ ] **Step 1: Run the full frontend checks**

Run: `npm run test && npm run build`

Expected: test suite PASS, production build PASS, with only any pre-existing bundle-size warning.

- [ ] **Step 2: Rebuild the Dockerized UI**

Run: `docker compose up -d --build metis-ui`

Expected:

```text
Container the-metis-ui  Recreated
Container the-metis-ui  Started
```

- [ ] **Step 3: Smoke-test key routes**

Run: `Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4173/overview'`

Expected: `StatusCode : 200`

Run: `Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4173/project-settings'`

Expected: `StatusCode : 200`

Run: `Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:4173/agents'`

Expected: `StatusCode : 200`

- [ ] **Step 4: Capture a visual smoke snapshot**

Run:

```powershell
& 'C:\Program Files\Google\Chrome\Application\chrome.exe' --headless --disable-gpu --window-size=1440,1200 --screenshot='C:\Users\Bagus\Documents\Project_Nanda\metis\tmp-product-language-smoke.png' 'http://127.0.0.1:4173/overview'
```

Expected: screenshot written successfully, and no dev/mock wording visible in the audited surfaces.

- [ ] **Step 5: Commit**

```bash
git add metis-ui docker-compose.yml
git commit -m "chore: verify product language alignment in docker"
```

## Self-Review

### Spec coverage

- Project picker: covered in Task 2
- Project settings reframing: covered in Task 3
- Organization/free-org model copy: covered in Task 3
- Overview cleanup: covered in Task 4
- Every page audit and removal of mock/dev wording: covered in Task 5
- Build and Docker verification: covered in Task 6

No spec gaps remain.

### Placeholder scan

- No `TBD`, `TODO`, or “similar to above” placeholders remain
- Each task names exact files and explicit verification commands
- Every copy-audit task includes concrete examples of replacement copy

### Type consistency

- Route naming consistently uses `project-settings`
- The shell selection model consistently uses `projectId`
- Product nouns remain consistent: organization, project, agent, tool, knowledge base, run, conversation

