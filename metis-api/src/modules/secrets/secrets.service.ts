import { getDb } from '../../db/client.js'

export class SecretsService {
  async getSecrets(projectId: string): Promise<Record<string, string>> {
    const db = getDb()
    const { data, error } = await db
      .from('project_secrets')
      .select('name, value_encrypted')
      .eq('project_id', projectId)
    if (error) throw new Error(`Failed to fetch secrets: ${error.message}`)
    return Object.fromEntries((data ?? []).map((s: { name: string; value_encrypted: string }) => [s.name, s.value_encrypted]))
  }

  injectSecrets(template: string, secrets: Record<string, string>): string {
    return template.replace(/\{\{secrets\.([\w]+)\}\}/g, (_, name) => {
      return secrets[name] ?? `{{secrets.${name}}}`
    })
  }
}
