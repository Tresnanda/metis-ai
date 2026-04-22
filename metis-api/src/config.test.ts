import { describe, it, expect, afterEach, vi } from 'vitest'

describe('getConfig', () => {
  const originalEnv = { ...process.env }

  afterEach(() => {
    process.env = { ...originalEnv }
    vi.resetModules()
  })

  it('throws when required env vars are missing', async () => {
    process.env = {
      NODE_ENV: 'test',
    } as any

    vi.resetModules()
    const { getConfig, resetConfig } = await import('./config.js')
    resetConfig()

    // SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are still required
    expect(() => getConfig()).toThrow()
  })

  it('returns parsed config with valid env vars', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key'
    process.env.OPENROUTER_API_KEY = 'sk-or-test'

    vi.resetModules()
    const { getConfig, resetConfig } = await import('./config.js')
    resetConfig()
    const config = getConfig()

    expect(config.PORT).toBe(3010)
    expect(config.SUPABASE_URL).toBe('https://example.supabase.co')
    expect(config.SUPABASE_SERVICE_ROLE_KEY).toBe('service-key')
    // OPENROUTER_API_KEY is optional — defaults to '' if not set
    expect(config.OPENROUTER_API_KEY).toBe('sk-or-test')
  })

  it('uses empty string for OPENROUTER_API_KEY when not set', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key'
    delete process.env.OPENROUTER_API_KEY

    vi.resetModules()
    const { getConfig, resetConfig } = await import('./config.js')
    resetConfig()
    const config = getConfig()

    expect(config.OPENROUTER_API_KEY).toBe('')
  })

  it('uses default values for optional env vars', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-key'
    process.env.OPENROUTER_API_KEY = 'sk-or-test'

    vi.resetModules()
    const { getConfig, resetConfig } = await import('./config.js')
    resetConfig()
    const config = getConfig()

    expect(config.REDIS_HOST).toBe('localhost')
    expect(config.REDIS_PORT).toBe(6379)
  })

  it('uses default PYTHON_EXECUTOR_URL when not set', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key'
    process.env.OPENROUTER_API_KEY = 'test-or-key'
    delete process.env.PYTHON_EXECUTOR_URL

    vi.resetModules()
    const { getConfig, resetConfig } = await import('./config.js')
    resetConfig()
    const config = getConfig()
    expect(config.PYTHON_EXECUTOR_URL).toBe('http://metis-python-executor:8001')
  })

  it('uses provided PYTHON_EXECUTOR_URL', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-key'
    process.env.OPENROUTER_API_KEY = 'test-or-key'
    process.env.PYTHON_EXECUTOR_URL = 'http://localhost:8001'

    vi.resetModules()
    const { getConfig, resetConfig } = await import('./config.js')
    resetConfig()
    const config = getConfig()
    expect(config.PYTHON_EXECUTOR_URL).toBe('http://localhost:8001')
  })
})
