# Metis Product Model Alignment

Date: 2026-04-23

## Goal

Align the frontend information architecture, labels, empty states, and all route-level copy with the real Metis product model:

- Users authenticate with Supabase before entering the app
- A user can belong to multiple organizations
- Every user gets one default free organization
- A free organization contains exactly one project
- Paid organizations can invite additional users
- Organizations can contain multiple projects
- Projects are the main workspace boundary for operational assets
- Project-scoped assets include secrets, LLM providers, MCP connections, API keys, agents, tools, knowledge bases, runs, and conversations

This pass is a full frontend product-language alignment audit, not a full authentication implementation.

## Current Problems

- The app still exposes developer-session concepts in primary product surfaces
- The `Settings` page is overloaded with bootstrap and local-dev language
- The shell does not expose a proper project switcher
- Multiple pages still contain mock, speculative, or fallback wording that does not match the project-scoped SaaS model
- The current IA does not clearly separate organization management from project configuration

## Audit Requirement

This pass must audit every user-facing page and shared shell surface in `metis-ui`, not just the overview and settings pages.

That includes:

- shell navigation and top bar
- overview
- agents index
- agent editor
- tools index
- tool editor
- knowledge bases index
- knowledge base detail
- runs index
- run detail
- conversations index
- conversation detail
- organizations
- project settings / current projects surface
- placeholder / not-found surfaces
- shared reusable cards that display product copy

The goal is to remove all mock/dev-flavored language from every page, not simply reduce it.

## Copy Audit Findings

The current audit found remaining issues in these areas:

- `Overview`: aspirational and mock-dashboard wording such as editorial KPI language, synthetic activity copy, and fallback auth-state messaging
- `Settings`: bootstrap and JWT-specific wording that belongs to implementation detail, not product UX
- `Projects`: developer-oriented session/base URL language and API-bypass framing
- `ConnectionCard`: explicit token/header/API-base wording that is only acceptable if clearly quarantined as a development-only utility
- `Router` fallback: generic placeholder language
- `Mock data sources`: seeded strings in `src/data/mock.ts` still influence visible labels and cards
- `Shell`: still presents the workspace generically rather than clearly surfacing org/project context

Other pages may already be structurally sound, but still need a route-by-route copy check so no page ships with mock-style phrasing, speculative claims, or developer-internal wording.

## Scope

This pass will:

- audit every page and shared shell surface for mock/dev-flavored copy
- Add a project picker in the shell
- Reframe the shell and navigation around the active project context
- Rename `Settings` to `Project Settings`
- Reposition organization management as a distinct surface
- Rewrite remaining mock, placeholder, speculative, or misleading product copy
- Preserve guided forms and keep raw JSON behind advanced toggles

This pass will not:

- Build the full Supabase auth UI and session lifecycle
- Add role/permission enforcement beyond current backend behavior
- Redesign the entire visual system
- Invent fake product telemetry or synthetic operational narratives just to fill space

## Recommended IA

### Primary Navigation

- Overview
- Agents
- Tools
- Knowledge Bases
- Runs
- Conversations

### Secondary Navigation

- Project Settings
- Organizations

`Projects` should stop acting like a top-level parallel section unless it is needed for broader project administration later. Project switching should primarily happen through the shell picker.

## Data Model Assumptions

### Organization

- Top-level account container
- Can be free or paid
- Free org is auto-created for new users
- Paid orgs can invite users
- Users can belong to multiple orgs

### Project

- Main operational workspace inside an org
- Free orgs have one project only
- Paid orgs can have multiple projects
- Project membership grants access to project configuration and assets

### Project Assets

- Secrets
- LLM Providers
- MCP Connections
- Project API key
- Agents
- Tools
- Knowledge Bases
- Runs
- Conversations

### Reusability Rules

- Tools are project-level reusable assets attached to agents
- Knowledge bases are project-level reusable assets attached to agents
- Agents do not own tools or KBs directly

## Shell Changes

### Header

Add a project switcher in the top bar that:

- Shows the active project name
- Can switch between accessible projects
- Defaults to the last used project when available
- Falls back to the first accessible project when none is stored

The header should also show the active organization context in a lightweight way so users understand which workspace boundary they are inside.

The shell copy must stop using generic or abstract “workspace” wording when more specific organization/project wording is available.

### Sidebar

Keep the current main operational navigation, but replace `Settings` with `Project Settings`. Keep `Organizations` as the place for org-level membership and invite management.

## Page Reframing

### Overview

The overview must never ask users to think about tokens, API setup, or auth internals. It should describe project posture in product language:

- active project health
- agent and run visibility
- knowledge and retrieval status
- project readiness

It must also stop using synthetic dashboard writing that sounds invented rather than product-grounded. If live data is unavailable, the page should use calm, honest empty-state language instead of pretend metrics or pretend activity.

### Project Settings

This page becomes the home for project-scoped configuration:

- Secrets
- LLM Providers
- MCP Connections
- Project API key

The current developer-oriented session override UI can remain temporarily only if it is clearly quarantined as a local development utility. It should not dominate the page or read like the primary product flow.

### Organizations

This page should focus on:

- current organization
- accessible organizations
- invite workflows
- org switching
- explanation of free-org defaults vs invited paid org access

The copy should explain the free-org model clearly:

- each user gets one free org by default
- free orgs are single-project
- paid orgs support invites and collaborative project work

### Projects

This page should either:

- be removed from primary navigation for now, or
- become a supporting admin surface for viewing and creating projects within the current organization

The shell picker should be the default way users move between projects.

If the page remains, it should read as project administration, not as a development or connection surface.

## Copy Rules

- Do not mention JWT, Supabase tokens, API headers, or raw auth mechanics in end-user-facing operational pages
- Use product nouns consistently: organization, project, agent, tool, knowledge base, run, conversation
- Mention technical auth/session details only in clearly marked developer or advanced areas
- Replace mock-stat phrasing and generic “AI SaaS” copy with project-aware wording
- Do not invent fake activity, fake success stories, fake operational alerts, or fake productivity language as filler
- Prefer honest empty states over synthetic demo copy
- Every route should read as if it belongs to the shipped product, not a prototype or internal console

## Form Strategy

For v1:

- default to guided, human-readable forms
- hide raw JSON behind explicit advanced toggles
- preserve easy editing for schemas, triggers, and tool steps wherever possible

## Error Handling

- If no active project is selected, surfaces should show a clear project-selection state instead of generic loading or fallback messaging
- If a user has no additional projects, the picker should still show the current project cleanly
- If organization or project data is unavailable, avoid exposing low-level auth jargon in the default UI
- If a feature area has no live records yet, show truthful next-step guidance rather than seeded or invented content

## Testing

Validate:

- every page route and shared shell surface has been reviewed for product-language alignment
- shell project switching updates visible context
- renamed navigation routes render correctly
- overview contains no token/bootstrap/developer wording
- project settings contains project-scoped config surfaces
- organizations surface reflects org membership and invite intent
- existing CRUD pages still work under the new wording and navigation structure
- no visible page relies on mock narrative copy to explain itself

## Implementation Notes

- Reuse existing `/api/v1/me/projects` support where possible
- Continue storing selected project locally until full auth/session orchestration is implemented
- Keep the existing local developer connection override, but confine it to project settings and label it clearly as non-product behavior
- Review `src/data/mock.ts` and any seeded fallback strings so they no longer leak mock product narration into visible UI

## Success Criteria

This pass is successful when:

- the app reads like a project-scoped SaaS/PaaS product instead of a dev console
- no page still reads like a mockup, demo board, or developer bootstrap screen
- users can switch projects from the shell
- org-level and project-level responsibilities are clearly separated
- mock or misleading auth/setup copy is removed from main product pages
