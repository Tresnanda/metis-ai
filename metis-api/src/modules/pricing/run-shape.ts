export interface UsageFields {
  input_tokens: number | null
  output_tokens: number | null
  cached_input_tokens: number | null
  cost_usd: number | null
  pricing_model_version: string | null
}

// Supabase returns numeric(12,8) as string — coerce to number, preserve null
const coerce = (v: unknown): number | null =>
  v === null || v === undefined ? null : typeof v === 'number' ? v : Number(v)

export function shapeRun<T extends Record<string, unknown>>(row: T): Omit<T, keyof UsageFields> & { usage: UsageFields } {
  const {
    input_tokens,
    output_tokens,
    cached_input_tokens,
    cost_usd,
    pricing_model_version,
    ...rest
  } = row

  return {
    ...rest,
    usage: {
      input_tokens: coerce(input_tokens),
      output_tokens: coerce(output_tokens),
      cached_input_tokens: coerce(cached_input_tokens),
      cost_usd: coerce(cost_usd),
      pricing_model_version: pricing_model_version as string | null,
    },
  } as Omit<T, keyof UsageFields> & { usage: UsageFields }
}
