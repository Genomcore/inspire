import { existsSync, readFileSync } from 'node:fs'

import { DerivationError } from '@/errors/derivation-error'
import type { FeatureReading } from '@/interfaces/feature-reading'
import { readFeature } from '@/project/read-feature'

export function readFeatureFiles(files: readonly string[], usage: string): FeatureReading[] {
  if (files.length === 0 || files.some((file) => !file.endsWith('.feature.md'))) throw new DerivationError(2, usage)
  const missing = files.find((file) => !existsSync(file))
  if (missing !== undefined) throw new DerivationError(3, `No feature file found: ${missing}`)
  return files.map((file) => readFeature(file, readFileSync(file, 'utf8')))
}
