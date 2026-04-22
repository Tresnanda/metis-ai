import Ajv, { type ValidateFunction } from 'ajv'

const ajv = new Ajv()
const schemaCache = new Map<string, ValidateFunction>()

export interface ValidationResult {
  valid: boolean
  errors: string[]
}

export function validateOutput(
  raw: string,
  schema: Record<string, unknown>
): ValidationResult {
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()

  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    return { valid: false, errors: ['Output is not valid JSON'] }
  }

  const key = JSON.stringify(schema)
  let validate = schemaCache.get(key)
  if (!validate) {
    validate = ajv.compile(schema)
    schemaCache.set(key, validate)
  }
  const valid = validate(parsed) as boolean

  if (!valid) {
    const errors = (validate.errors ?? []).map(e =>
      `${e.instancePath || '(root)'} ${e.message ?? 'unknown error'}`.trim()
    )
    return { valid: false, errors }
  }

  return { valid: true, errors: [] }
}

export function correctionPrompt(errors: string[]): string {
  return (
    `Your previous response did not match the required JSON schema. ` +
    `Errors: ${errors.join('; ')}. ` +
    `Please respond again with valid JSON that satisfies the schema.`
  )
}
