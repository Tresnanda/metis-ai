import type { TraceEntry } from '../../types.js'

export interface AggregatedUsage {
  input_tokens: number
  output_tokens: number
  cached_input_tokens: number
  cost_usd: number | null
  pricing_model_version: string | null
}

/**
 * Sums usage across every trace entry that has a `.usage` object.
 *
 * Returns null `cost_usd` if ANY entry had a null cost (unknown model) —
 * prevents reporting partial cost as if it were complete.
 *
 * `pricing_model_version` is taken from the first entry that carries one.
 */
export function aggregateTraceUsage(trace: TraceEntry[]): AggregatedUsage {
  let input = 0
  let output = 0
  let cached = 0
  let cost: number | null = 0
  let version: string | null = null
  let sawAny = false

  for (const e of trace) {
    if (!e.usage) continue
    sawAny = true
    input += e.usage.input_tokens
    output += e.usage.output_tokens
    cached += e.usage.cached_input_tokens
    if (version === null) version = e.usage.pricing_model_version
    if (cost !== null) {
      if (e.usage.cost_usd === null) cost = null
      else cost += e.usage.cost_usd
    }
  }

  return {
    input_tokens: input,
    output_tokens: output,
    cached_input_tokens: cached,
    cost_usd: sawAny ? cost : 0,
    pricing_model_version: version,
  }
}
