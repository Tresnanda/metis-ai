# Metis Frontend Redesign Design Spec

**Date:** 2026-04-23  
**Status:** Approved (visual direction locked)  
**Scope:** Frontend IA/UX redesign with backend behavior parity

## 1. Goal
Design a desktop/tablet-first frontend for Metis with a creative-studio feel and tech minimalism, while preserving backend contracts and feature behavior.

## 2. Constraints
- Backend logic remains 1:1 compatible with recreated Metis backend.
- Navigation IA is fixed:
  - Main: `Overview`, `Agents`, `Tools`, `Knowledge Bases`, `Runs`, `Conversations`
  - Bottom: `Settings`, `Organizations`, `Projects`
- `Runs` and `Conversations` are global project pages (not agent-scoped).
- Device target for v1: desktop/tablet.

## 3. Design Stack
- Component baseline: shadcn/ui via MCP (`mcp__shadcn__*`).
- Component inspiration/variants: 21st.dev MCP (`mcp__21st_magic__*`).
- Design quality workflow: `impeccable` + `make-interfaces-feel-better` skills.
- Note: `ui-ux-pro-max` is unavailable in this workspace; above stack is the approved substitute.

## 4. Architecture (Approach 1)
Single unified app shell with shared interaction system across feature modules.

### 4.1 Route Groups
- `/overview`
- `/agents`, `/agents/:agentId`
- `/tools`, `/tools/:toolId`
- `/knowledge-bases`, `/knowledge-bases/:kbId`
- `/runs`, `/runs/:runId`
- `/conversations`, `/conversations/:conversationId`
- `/settings`, `/organizations`, `/projects`

### 4.2 Shared State Model
- Server state: TanStack Query.
- URL state is source of truth for filter/sort/pagination.
- Local persisted UI state per user/page: density, column visibility, panel collapse, saved presets.

### 4.3 Reusable Page Templates
- `IndexPageLayout`: title, actions, filter bar, table/grid.
- `EditorLayout`: sticky header + multi-pane editor.
- `InspectorLayout`: list/table + detail inspector.

## 5. Visual System
- Tone: creative studio + tech minimalism.
- Layout direction: A3 cloud-pastel atmosphere with **frosted light sidebar**.
- Typography: high hierarchy contrast, tabular numerals in dynamic data.
- Surfaces: subtle layered shadows, concentric radii, restrained borders.
- Motion: short interruptible transitions only for state changes.
- Density: adaptive default (comfortable) with per-page compact toggle.

### 5.1 Color Tokens (Locked)
- Backgrounds:
  - Primary page: `#FAF9F6` (warm off-white)
  - Secondary contrast zones: `#F0F2F5` (pale slate)
- Surfaces:
  - Elevated: `#FFFFFF`
  - Base panel/card: `#F8F8F7`
- Primary interactive accent: `#7B82C4` (muted indigo)
- Supporting accents (categorization, node types, tags):
  - `#A8C4DC` (pastel blue)
  - `#F5E6C0` (pale amber)
  - `#F2C8D0` (soft pink)
  - `#C4DCCA` (gentle green)
- State colors:
  - Info `#5B9BD5`
  - Success `#6DB37E`
  - Warning `#E8A84C`
  - Danger `#D96B6B`
- Rules:
  - Color is for orientation, not decoration.
  - UI must remain calm if accents are removed.
  - Avoid high-saturation large fills.
  - Borders/shadows remain low-contrast.

## 6. Feature UX Flows
### 6.1 Overview
Balanced above-the-fold mix:
- Project health summary (success rate, latency, errors, token/cost trend)
- Recent activity feed
- Quick actions (`Create Agent`, `Create Tool`, `Ingest KB`)

### 6.2 Agents
- Global searchable list.
- Full-page editor route (`/agents/:id`) with tabs:
  - Configuration
  - Tools attachment
  - Test Chat
  - Usage

### 6.3 Tools
- Node-graph-first builder (xyflow), canvas-dominant.
- In-canvas controls:
  - `+ Add Node`
  - `Test Input`
  - `Run Tool` (step 1 to end)
- Per-node actions inside node chrome:
  - `Run this node only`
  - `Run from this node to end`
- Right panel mode:
  - Node selected: node configuration
  - No node selected: tool configuration (`name`, `description`, input schema easy-fields mode with expert JSON toggle)
- Right panel also includes `Run Logs` and `Output` sections.

### 6.4 Knowledge Bases
- KB index + detail.
- Ingest pipeline UX (file/url/text, status + retries).
- Quick semantic search test within detail.

### 6.5 Runs (Global)
- Filterable global runs table.
- Detail inspector route with timeline + step detail + raw payload.

### 6.6 Conversations (Global)
- Filterable global conversation list.
- Conversation detail with linked run trace jump points.

### 6.7 Settings/Organizations/Projects
- Settings: preferences + user-level controls.
- Organizations: membership/switching context.
- Projects: project context, secrets, MCP connections.

## 7. Accessibility and Quality Baseline
- Keyboard navigable sidebar, table controls, and inspectors.
- Clear focus states and color contrast checks.
- Minimum target sizes for interactive controls.
- No decorative motion that blocks productivity.

## 8. Risks and Mitigations
- Risk: UI inconsistency across modules.
  - Mitigation: enforce shared page templates and component primitives.
- Risk: design drift while moving fast.
  - Mitigation: use MCP-sourced components through a single tokenized design system.
- Risk: over-complex desktop UI.
  - Mitigation: progressive disclosure in inspectors and advanced controls.

## 9. Implementation Readiness
This spec is now ready for a detailed implementation plan with task-level file ownership, acceptance tests, and rollout sequence.
