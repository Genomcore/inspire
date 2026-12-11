import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { isMissingFile } from '@/errors/is-missing-file'

export function readScreenIdMap(repoRoot: string, specRoot: string): ReadonlyMap<string, string> {
  const path = `${specRoot}/_migration/id-map.json`
  let text: string
  try {
    text = readFileSync(resolve(repoRoot, path), 'utf8')
  } catch (error) {
    if (isMissingFile(error)) return new Map()
    throw error
  }
  let document: unknown
  try {
    document = JSON.parse(text)
  } catch {
    throw new Error(`${path} is not JSON`)
  }
  const screens = document !== null && typeof document === 'object' && 'screens' in document ? document.screens : undefined
  if (screens === null || typeof screens !== 'object' || Array.isArray(screens)) throw new Error(`${path} must hold a screens object`)
  const aliases = new Map<string, string>()
  for (const [oldId, newId] of Object.entries(screens)) {
    if (typeof newId !== 'string' || newId === '') throw new Error(`${path} maps screen ${oldId} to no id`)
    aliases.set(oldId, newId)
  }
  return aliases
}
