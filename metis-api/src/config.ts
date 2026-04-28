import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3010),
  SUPABASE_URL: z.string().url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  PYTHON_EXECUTOR_URL: z.string().url().default('http://metis-python-executor:8001'),
  API_BASE_URL: z.string().optional().default('http://localhost:3010'),
  ALLOW_SELF_SIGNUP: z.string().optional().default('true'),
  DEV_BYPASS_PROJECT_ID: z.string().optional(),
})

export type Config = z.infer<typeof envSchema>

let _config: Config | null = null

export function getConfig(): Config {
  if (_config) return _config
  const result = envSchema.safeParse(process.env)
  if (!result.success) {
    throw new Error(`Invalid environment: ${JSON.stringify(result.error.flatten().fieldErrors)}`)
  }
  _config = result.data
  return _config
}

// Call in tests to reset between runs
export function resetConfig(): void {
  _config = null
}
