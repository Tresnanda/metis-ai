// metis-api/scripts/seed-beme-agents.ts
// Run with: npx tsx scripts/seed-beme-agents.ts
import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

const PROJECT_ID = '36f83b33-cc36-4fcb-8ced-9bb93ca78397'

const MODEL_MAP: Record<string, string> = {
  'relevance-performance-optimized': 'anthropic/claude-sonnet-4-6',
  'google-gemini-3-pro-preview': 'google/gemini-2.5-pro',
  'openai/gpt-4o': 'openai/gpt-4o',
}

async function seedAgent(raiPath: string) {
  const raw = JSON.parse(readFileSync(raiPath, 'utf-8'))

  const agent = {
    id: raw.agent_id,
    project_id: PROJECT_ID,
    name: raw.name,
    instructions: raw.system_prompt,
    params_schema: raw.params_schema ?? {},
    model: MODEL_MAP[raw.model] ?? raw.model ?? 'anthropic/claude-sonnet-4-6',
    temperature: raw.temperature ?? 0,
    max_iterations: raw.autonomy_limit ?? 20,
    action_behaviour: 'always-ask',
    output_schema: null,
    memory_config: {
      recent_window: 20,
      summary_threshold: 50,
      summary_model: 'anthropic/claude-haiku-4-5',
      kb_retrieval_enabled: false,
    },
    published: true,
  }

  const { error } = await supabase.from('agents').upsert(agent, { onConflict: 'id' })
  if (error) {
    console.error(`Failed to seed ${raw.name}:`, error.message)
    process.exit(1)
  } else {
    console.log(`✓ Seeded agent: ${raw.name} (${raw.agent_id})`)
    console.log(`  Model mapped: ${raw.model} → ${agent.model}`)
  }
}

// Seed both BeMe agents
const workspace = join(__dirname, '..', '..', '..') // metis-api/scripts/../../.. = Nnada_Work
await seedAgent(join(workspace, 'agent_bd80b27c-1acc-44c5-b4d5-c1c783460c8b.rai'))
await seedAgent(join(workspace, 'onboarding_agent.rai'))
console.log('\nDone. Both agents are ready in The Metis.')
