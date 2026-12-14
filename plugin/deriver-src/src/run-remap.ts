import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { DerivationError } from '@/errors/derivation-error'
import { readKbRoots } from '@/kb/read-kb-roots'
import { deriveBoundActions } from '@/remap/derive-bound-actions'
import { readBindingCandidates } from '@/remap/read-binding-candidates'
import { readRemap } from '@/remap/read-remap'
import { serializeBoundActions } from '@/remap/serialize-bound-actions'

const usage = 'Usage: remap reading [--before DIR] [--after DIR] | remap bound-actions [--paths FILE] | remap binding-candidates --sources FILE [--paths FILE]'

function option(args: readonly string[], name: string): string | undefined {
  const index = args.indexOf(name)
  if (index === -1) return undefined
  const value = args[index + 1]
  if (value === undefined) throw new DerivationError(2, usage)
  return value
}

function pathSet(file: string | undefined): Set<string> | undefined {
  if (file === undefined) return undefined
  return new Set(readFileSync(file, 'utf8').split('\n').filter((line) => line !== ''))
}

function remap(args: readonly string[]): unknown {
  const [mode, ...rest] = args
  const repoRoot = process.cwd()
  if (mode === 'reading') {
    const before = option(rest, '--before')
    const after = option(rest, '--after')
    return readRemap(repoRoot, before === undefined ? undefined : resolve(before), after === undefined ? undefined : resolve(after))
  }
  if (mode === 'bound-actions') {
    const { kbRoot, specRoot } = readKbRoots()
    return serializeBoundActions(deriveBoundActions(repoRoot, specRoot, { ...process.env, SDD_KB_ROOT: kbRoot, SDD_SPEC_ROOT: specRoot }, pathSet(option(rest, '--paths'))))
  }
  if (mode === 'binding-candidates') {
    const sources = option(rest, '--sources')
    if (sources === undefined) throw new DerivationError(2, usage)
    return readBindingCandidates(repoRoot, JSON.parse(readFileSync(sources, 'utf8')) as string[], pathSet(option(rest, '--paths')))
  }
  throw new DerivationError(2, usage)
}

export function runRemap(args: readonly string[]): void {
  try {
    console.log(JSON.stringify(remap(args)))
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = error instanceof DerivationError ? error.exitCode : 1
  }
}
