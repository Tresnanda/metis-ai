export function formatDateTime(value?: string | null) {
  if (!value) return "Not available"

  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

export function formatCurrency(value?: number | null) {
  if (value === null || value === undefined || Number.isNaN(value)) return "$0.00"
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
  }).format(value)
}

export function formatCompactNumber(value?: number | null) {
  if (value === null || value === undefined || Number.isNaN(value)) return "0"
  return new Intl.NumberFormat("en-US", { notation: "compact" }).format(value)
}

export function summarizeValue(value: unknown): string {
  if (value === null || value === undefined) return "No data"
  if (typeof value === "string") return value
  if (typeof value === "number" || typeof value === "boolean") return String(value)
  if (Array.isArray(value)) return value.length === 0 ? "No items" : `${value.length} item${value.length === 1 ? "" : "s"}`

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 3)
    if (entries.length === 0) return "Empty object"
    return entries
      .map(([key, entryValue]) => `${key}: ${typeof entryValue === "string" ? entryValue : summarizeValue(entryValue)}`)
      .join(" · ")
  }

  return String(value)
}

export function prettifyJson(value: unknown) {
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return String(value)
  }
}

export function parseJsonObject(raw: string) {
  try {
    const parsed = JSON.parse(raw) as unknown
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

export function parseLineList(raw: string) {
  return raw
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean)
}
