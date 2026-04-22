import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getConfig } from '../config.js'

let _client: SupabaseClient | null = null

export function getDb(): SupabaseClient {
  if (_client) return _client
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = getConfig()
  _client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false }
  })
  return _client
}
