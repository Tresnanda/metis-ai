import "@testing-library/jest-dom"
import { vi } from "vitest"

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, "crypto", {
    value: {
      randomUUID: () => "00000000-0000-4000-8000-000000000000",
    },
  })
}

if (!window.matchMedia) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }),
  })
}

if (!globalThis.ResizeObserver) {
  class ResizeObserverMock {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  }

  Object.defineProperty(globalThis, "ResizeObserver", {
    writable: true,
    value: ResizeObserverMock,
  })
}

if (!window.scrollTo) {
  Object.defineProperty(window, "scrollTo", {
    writable: true,
    value: vi.fn(),
  })
}

function jsonResponse(payload: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  )
}

globalThis.fetch = vi.fn((input: RequestInfo | URL) => {
  const url = String(input)

  if (url.includes("/health")) {
    return jsonResponse({ status: "ok", version: "1.0.0" })
  }

  if (url.includes("/api/v1/me/projects")) {
    return jsonResponse({
      data: [
        { id: "project-1", name: "Treshnanda Support", org_id: "org-1" },
        { id: "project-2", name: "Growth Ops", org_id: "org-1" },
      ],
    })
  }

  if (url.includes("/api/v1/agents/") && url.includes("/usage")) {
    return jsonResponse({
      data: {
        total_runs: 0,
        completed_runs: 0,
        failed_runs: 0,
        total_input_tokens: 0,
        total_output_tokens: 0,
        total_cached_input_tokens: 0,
        total_cost_usd: 0,
        by_day: [],
      },
    })
  }

  return jsonResponse({ data: [] })
}) as typeof fetch
