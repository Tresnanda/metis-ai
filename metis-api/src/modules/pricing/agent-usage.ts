import type { SupabaseClient } from '@supabase/supabase-js'

export const USAGE_ROW_LIMIT = 50_000

export interface AgentUsageRow {
  input_tokens: number | null
  output_tokens: number | null
  cached_input_tokens: number | null
  cost_usd: number | string | null
  completed_at: string | null
}

export interface UsageRowQueryResult {
  rows: AgentUsageRow[]
  truncated: boolean
}

export async function assertAgentInProject(
  db: SupabaseClient,
  agentId: string,
  projectId: string,
): Promise<boolean> {
  const { data } = await db
    .from('agents')
    .select('id')
    .eq('id', agentId)
    .eq('project_id', projectId)
    .single()
  return Boolean(data)
}

export async function queryAgentUsageRows(
  db: SupabaseClient,
  agentId: string,
  from: string | null,
  to: string | null,
  limit: number = USAGE_ROW_LIMIT,
): Promise<UsageRowQueryResult> {
  let q = db
    .from('agent_runs')
    .select('input_tokens, output_tokens, cached_input_tokens, cost_usd, completed_at')
    .eq('agent_id', agentId)
    .eq('status', 'completed')
  if (from) q = q.gte('completed_at', from)
  if (to) q = q.lte('completed_at', to)

  const { data, error } = await q.limit(limit + 1)
  if (error) throw error
  const all = (data ?? []) as AgentUsageRow[]
  if (all.length > limit) {
    return { rows: all.slice(0, limit), truncated: true }
  }
  return { rows: all, truncated: false }
}

export interface AgentUsageBreakdown {
  total_runs: number
  total_input_tokens: number
  total_output_tokens: number
  total_cached_input_tokens: number
  total_cost_usd: number | null
  by_day: Array<{ day: string; input: number; output: number; cost_usd: number | null }>
  truncated: boolean
}

export function aggregateAgentUsage(
  rows: AgentUsageRow[],
  truncated: boolean = false,
): AgentUsageBreakdown {
  let totalIn = 0
  let totalOut = 0
  let totalCached = 0
  let totalCost: number | null = 0
  const byDay = new Map<string, { input: number; output: number; cost_usd: number | null }>()

  for (const r of rows) {
    totalIn += r.input_tokens ?? 0
    totalOut += r.output_tokens ?? 0
    totalCached += r.cached_input_tokens ?? 0
    const cost = r.cost_usd == null ? null : Number(r.cost_usd)
    if (totalCost !== null) {
      if (cost === null) totalCost = null
      else totalCost += cost
    }
    if (r.completed_at) {
      const day = r.completed_at.slice(0, 10)
      const bucket = byDay.get(day) ?? { input: 0, output: 0, cost_usd: 0 as number | null }
      bucket.input += r.input_tokens ?? 0
      bucket.output += r.output_tokens ?? 0
      if (bucket.cost_usd !== null) {
        if (cost === null) bucket.cost_usd = null
        else bucket.cost_usd += cost
      }
      byDay.set(day, bucket)
    }
  }

  return {
    total_runs: rows.length,
    total_input_tokens: totalIn,
    total_output_tokens: totalOut,
    total_cached_input_tokens: totalCached,
    total_cost_usd: totalCost,
    by_day: [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, v]) => ({ day, ...v })),
    truncated,
  }
}
