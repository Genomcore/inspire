import { readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'

import type { KbUnit } from '@/interfaces/kb-unit'
import { deriveUnits } from '@/planner/derive-units'
import type { FrontierUnit } from '@/types/frontier-unit'

export async function scanUnit(project: string, command: readonly string[], candidate: FrontierUnit, env: Record<string, string | undefined>): Promise<KbUnit> {
  const body = readFileSync(resolve(project, candidate.path), 'utf8')
  const metadata = body.startsWith('---\n') ? body.slice(4, body.indexOf('\n---', 4)) : ''
  const lifecycle = candidate.kind === 'component' || candidate.kind === 'pattern' || candidate.kind === 'layout'
    ? body.match(/^\*\*State:\*\*\s*(\S+)/m)?.[1] ?? 'unknown'
    : metadata.match(/^lifecycle:\s*["']?([a-z-]+)/m)?.[1] ?? 'draft'
  try {
    const derived = await deriveUnits(command, [candidate], project, env)
    const result = derived[0]
    if (result === undefined) throw new Error('No derived unit')
    return { ...result.unit, referenced_by: [], lifecycle, missing: false, diagnostics: result.unit.claims === 0 ? ['Contract has no derived claims; inspect the specification before running.'] : [] }
  } catch (error) {
    const id = metadata.match(/^id:\s*["']?([^\s"']+)/m)?.[1]?.replaceAll('::', '.') ?? basename(candidate.path, '.md')
    return { kind: candidate.kind, id, path: candidate.path, module: metadata.match(/^module:\s*(\S+)/m)?.[1] ?? null, face: null, population: null, datastore: null, profiles: [], requires: [], claims: 0, referenced_by: [], lifecycle, missing: false, diagnostics: [error instanceof Error ? error.message : String(error)] }
  }
}
