# Metis UI

The frontend application for Metis — a creative command center for building, testing, and running AI agents.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite** (build tool)
- **Tailwind CSS v4** (utility-first styling)
- **shadcn/ui** (component primitives)
- **React Router v7** (routing)
- **TanStack Query** (server state management)
- **GSAP + ScrollTrigger** (landing page animations)
- **@xyflow/react** (tool canvas node editor)
- **Supabase** (auth client)

## Design System

### Pentagram Discipline
Maximum contrast, editorial typography, and a single electric blue accent against a strict black-and-white palette.

| Token | Value | Usage |
|-------|-------|-------|
| Background | `#ffffff` | Page background |
| Foreground | `#0a0a0a` | Primary text |
| Primary | `#0066ff` | CTAs, active states, handles |
| Muted | `#f5f5f5` | Secondary surfaces |
| Sidebar | `#0a0a0a` | Dark ink sidebar |
| Border | `rgba(0,0,0,0.08)` | Hairline borders |
| Radius | `0.5rem` | Universal corners |

### Layout
- **Sidebar**: Fixed 64px icon-only dark slab. Active state uses `#0066ff` indicator. Tooltips on hover.
- **Header**: Sticky top bar with border-bottom, white background.
- **Content**: Full-width fluid with `p-4 md:p-6` padding.

### Page Patterns
- **Overview**: Bento grid (3-column responsive)
- **List pages**: Filter bar + card grid
- **Editor pages**: Two-column XL (editor + inspector)
- **Detail pages**: Two-column split

## Development

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Type check
npx tsc --noEmit

# Run tests
npm test

# Build for production
npm run build
```

## Project Structure

```
src/
  app/              # Router, auth gate, providers
  components/       # UI components, layout, tool canvas
  data/             # Mock data, nav items
  hooks/            # Custom hooks
  lib/              # API client, utilities, presenters
  pages/            # Page components (all routes)
  index.css         # Tailwind entry + design tokens
```

## Environment Variables

Create a `.env` file:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_PUBLIC_API_BASE_URL=http://127.0.0.1:3010
```

## API Integration

The frontend communicates with `metis-api` at the base URL configured in `VITE_PUBLIC_API_BASE_URL`. See the root `AGENTS.md` for the full API contract.
