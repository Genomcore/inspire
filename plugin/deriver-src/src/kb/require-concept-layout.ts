import { statSync } from 'node:fs'
import { resolve } from 'node:path'

import { PlannerError } from '@/errors/planner-error'

const layeredDirectories = ['01_adr', '02_modules', '03_features', '04_domain', '05_screens']

export function requireConceptLayout(repoRoot: string, kbRoot: string): void {
  const specification = `${kbRoot}/01_spec`
  const layered = layeredDirectories.map((name) => `${kbRoot}/${name}`).filter((path) => isDirectory(repoRoot, path))
  if (layered.length > 0) {
    throw new PlannerError(5, `the knowledge base is still in the layered layout (${layered.join(', ')}): run /inspire:migrate to move it to ${specification}/.`)
  }
  if (!isDirectory(repoRoot, specification)) {
    throw new PlannerError(5, `the knowledge base has no ${specification}/, where INSPIRE 0.15.0 keeps the specification: run /inspire:migrate.`)
  }
}

function isDirectory(repoRoot: string, path: string): boolean {
  return statSync(resolve(repoRoot, path), { throwIfNoEntry: false })?.isDirectory() === true
}
