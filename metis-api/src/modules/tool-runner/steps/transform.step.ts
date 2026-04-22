import { interpolateObject } from './api.step.js'
import type { StepContext } from '../../../types.js'

export interface TransformStepConfig {
  output: Record<string, unknown>
}

export function runTransformStep(
  config: TransformStepConfig,
  context: StepContext
): Record<string, unknown> {
  return interpolateObject(config.output, context) as Record<string, unknown>
}
