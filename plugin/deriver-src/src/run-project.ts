import { readFileSync } from 'node:fs'

import { DerivationError } from '@/errors/derivation-error'
import { listKbLinkProblems } from '@/kb/list-kb-link-problems'
import { readKbRoots } from '@/kb/read-kb-roots'
import { findFrontier } from '@/planner/find-frontier'
import { resolveLayerProfiles } from '@/planner/resolve-layer-profiles'
import { listWikilinkFiles } from '@/project/list-wikilink-files'
import { readDocument } from '@/project/read-document'
import { readFeatureFiles } from '@/project/read-feature-files'
import { readProjectStack } from '@/project/read-project-stack'
import { runFeatures } from '@/project/run-features'
import { selectSourceSkills } from '@/project/select-source-skills'
import { serializeLayerProfiles } from '@/project/serialize-layer-profiles'

const usage = 'Usage: project frontier [--all] | project layer-profiles | project stack | project wikilinks | project link-problems | project documents FILE… | project feature FILE… | project features [--lines] [TEXT…] | project stack-skills FILE'

function project(args: readonly string[]): unknown {
  const [mode, argument] = args
  const repoRoot = process.cwd()
  if (mode === 'documents') {
    if (args.length < 2) throw new DerivationError(2, usage)
    return args.slice(1).map((file) => readDocument(readFileSync(file, 'utf8')))
  }
  if (mode === 'feature') return readFeatureFiles(args.slice(1), usage)
  if (mode === 'features') return runFeatures(repoRoot, args.slice(1))
  if (mode === 'stack-skills') {
    if (argument === undefined || args.length !== 2) throw new DerivationError(2, usage)
    const sources = JSON.parse(readFileSync(argument, 'utf8')) as { stack: string | null, skills: Record<string, string> }
    return selectSourceSkills(sources.stack, sources.skills)
  }
  const { kbRoot, specRoot } = readKbRoots()
  if (mode === 'frontier' && (argument === undefined || argument === '--all')) return findFrontier(repoRoot, specRoot, argument === undefined)
  if (args.length !== 1) throw new DerivationError(2, usage)
  if (mode === 'layer-profiles') return serializeLayerProfiles(resolveLayerProfiles(repoRoot, { ...process.env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot }))
  if (mode === 'stack') return readProjectStack(repoRoot, kbRoot)
  if (mode === 'wikilinks') return listWikilinkFiles(repoRoot, kbRoot, specRoot)
  if (mode === 'link-problems') return [...listKbLinkProblems(repoRoot, kbRoot, specRoot)]
  throw new DerivationError(2, usage)
}

export function runProject(args: readonly string[]): void {
  try {
    const result = project(args)
    if (typeof result === 'string') process.stdout.write(result)
    else console.log(JSON.stringify(result))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = error instanceof DerivationError ? error.exitCode : 1
  }
}
