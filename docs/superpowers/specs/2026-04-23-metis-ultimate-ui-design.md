# Metis Ultimate UI Design Spec

**Date:** 2026-04-23  
**Status:** Approved for planning  
**Scope:** Full frontend UX/UI redesign of `metis-ui` with backend/API behavior parity

## 1. Goal
Redesign Metis end-to-end so it feels premium, creative, and production-grade while keeping existing routes, backend contracts, and core domain language intact.

## 2. Locked Product Decisions
- Product posture: **Creator-first workspace**
- `/overview` default: **Builder Launchpad**
- Primary daily user: **AI builder/automation engineer**
- Visual style: **Premium Minimal Studio** with a creative edge
- Copy tone: **Clear/professional** with subtle personality
- Navigation model: **Stable left rail + command palette + contextual top actions**
- Section naming: **Keep backend-aligned names** (`Agents`, `Tools`, `Knowledge Bases`, `Runs`, `Conversations`)
- Default density: **Comfortable** with compact toggle
- Delivery approach: **Foundational system first**, then page-by-page migration

## 3. Design + Engineering Stack
- Runtime: `React 18`, `TypeScript`, `Vite`
- Styling foundation: `Tailwind CSS v4` + rewritten design tokens
- Core UI primitives: `shadcn/ui` via MCP (`mcp__shadcn__*`)
- Premium component sourcing/inspiration: `21st.dev` MCP (`mcp__21st_magic__*`)
- Data/state: `@tanstack/react-query` + `react-router-dom`
- Graph editor: `@xyflow/react` (retained; redesigned UX/chrome)
- Icons: `lucide-react`
- Motion: CSS transitions + `tw-animate-css` (subtle and interruptible)
- Design quality workflow: `brainstorming` + `ui-ux-pro-max` + `make-interfaces-feel-better`

## 4. Information Architecture

### 4.1 Global Navigation (unchanged)
- Main: `Overview`, `Agents`, `Tools`, `Knowledge Bases`, `Runs`, `Conversations`
- Bottom: `Settings`, `Organizations`, `Projects`

### 4.2 Route Model (unchanged)
- `/overview`
- `/agents`, `/agents/:agentId`
- `/tools`, `/tools/:toolId`
- `/knowledge-bases`, `/knowledge-bases/:kbId`
- `/runs`, `/runs/:runId`
- `/conversations`, `/conversations/:conversationId`
- `/settings`, `/organizations`, `/projects`

### 4.3 Shell Model
- Persistent left rail for muscle-memory navigation
- Contextual top bar (title, status, quick actions, command prompt)
- Global command palette (`Cmd/Ctrl+K`) for jump/create/run actions

## 5. Visual System

### 5.1 Typography
- Heading family: `Archivo`
- Body/UI family: `Space Grotesk`
- Dynamic numeric fields: tabular numerals

### 5.2 Color Direction
- Base neutrals: warm light surfaces (`#FAF9F6`, `#F8F8F7`, `#FFFFFF`)
- Primary text: deep neutral (`#171717`)
- Primary interaction accent: muted indigo family centered around `#7B82C4`
- Supporting accents: limited pastel semantic tones only (blue/green/amber/rose)

### 5.3 Shape, Depth, and Motion
- Concentric radius system across nested surfaces
- Soft layered shadows; restrained border usage
- Minimum 40x40 interactive hit areas
- Transition durations mostly `150-220ms`
- Subtle stagger where needed; avoid heavy first-load theatrics
- Press feedback uses `scale(0.96)` on key controls

## 6. Page UX Blueprint

### 6.1 Overview (`/overview`) - Builder Launchpad
- Continue-building block (recent draft agents/tools with resume actions)
- Quick-create strip (`New Agent`, `New Tool`, `Ingest KB`)
- Lightweight operational snapshot (queue/failures/active conversations)
- Recent activity feed with deep links

### 6.2 Agents Index (`/agents`)
- Search/filter/sort controls + density toggle
- Comfortable default table/list with publish and freshness signals

### 6.3 Agent Editor (`/agents/:agentId`) - Dedicated Full Page
- Header actions: save, publish/unpublish, test-run entry
- Tab model: `Configuration`, `Tools`, `Test Chat`, `Usage`
- Main editor panel + contextual side inspector

### 6.4 Tools Index (`/tools`)
- Search and filter controls
- Pipeline preview and quick run affordances

### 6.5 Tool Editor (`/tools/:toolId`) - n8n-style Canvas
- Canvas-dominant node graph UX (`xyflow`)
- Top toolbar: add node, test input, run tool, save
- Per-node actions: run node only, run from node to end
- Right inspector mode switch: tool-level vs node-level config
- Bottom/adjacent diagnostics: logs + output preview

### 6.6 Knowledge Bases (`/knowledge-bases`, `/knowledge-bases/:kbId`)
- Index + detail with document inventory
- Ingest panel for file/url/text with visible status/retry
- Embedded semantic-search test area

### 6.7 Runs (`/runs`, `/runs/:runId`)
- Global run table with strong status/time semantics
- Detail inspector route with timeline, payload, retry/cancel controls

### 6.8 Conversations (`/conversations`, `/conversations/:conversationId`)
- Filterable conversation list
- Thread detail with run-trace jump points

### 6.9 Admin (`/settings`, `/organizations`, `/projects`)
- Cleaner grouped controls
- Projects surfaces secrets and MCP connections as first-class operations

## 7. Component Architecture
- Template layer:
  - `LaunchpadLayout`
  - `IndexLayout`
  - `EditorLayout`
  - `InspectorLayout`
- Shared components:
  - `AppShell`
  - `CommandPalette`
  - `SectionHeader`
  - `MetricCard`
  - `StatusBadge`
  - `FilterBar`
  - `InspectorPanel`
  - `CanvasToolbar`
- Policy: all external pattern imports are token-normalized before adoption

## 8. Quality Bar and Interaction Rules
`make-interfaces-feel-better` rules are mandatory:
- Concentric radii and optical alignment
- Layered depth and non-harsh separators
- Tabular numerals for changing metric fields
- Specific transitions only (no `transition: all`)
- Keyboard focus clarity and 40x40 target minimums

## 9. Verification Gates
Before declaring redesign done:
- `npm --prefix metis-ui run test`
- `npm --prefix metis-ui run build`
- Route smoke for all main routes and editor routes
- Keyboard/focus pass across shell, filters, dialogs, and editors
- Desktop/tablet responsive pass

## 10. Non-goals
- No backend API contract changes
- No route IA renaming or route tree changes
- No heavy decorative motion that harms productivity

## 11. Risks and Mitigations
- Risk: visual inconsistency during migration
  - Mitigation: foundation-first rollout + strict template system
- Risk: component drift from mixed sources
  - Mitigation: normalize all imported components to Metis tokens
- Risk: editor complexity overload
  - Mitigation: progressive disclosure in inspectors and advanced controls

## 12. Implementation Readiness
This spec is approved and ready to transition into a task-level implementation plan.
