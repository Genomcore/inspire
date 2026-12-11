import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

import { readKbRoots } from '@/kb/read-kb-roots'
import { listProjectSkills } from '@/contracts/list-project-skills'
import { MarkdownDocument } from '@/contracts/markdown-document'
import { normalizeText } from '@/contracts/normalize-text'
import { readDatastores } from '@/contracts/read-datastores'
import { selectProfileSkills } from '@/contracts/select-profile-skills'
import { selectStackSkills } from '@/contracts/select-stack-skills'
import type { MarkdownReader } from '@/interfaces/markdown-reader'
import { listMarkdownFiles } from '@/kb/list-markdown-files'
import { bundleNameId } from '@/kb/bundle-name-id'
import { typedName } from '@/kb/typed-name'
import type { LayerProfiles } from '@/types/layer-profiles'

export function resolveLayerProfiles(repoRoot: string, env: Record<string, string | undefined>): LayerProfiles {
  const { kbRoot, specRoot } = readKbRoots(env)
  const reader = createReader(repoRoot)
  const stackPath = `${kbRoot}/00_bootstrap/stack.md`
  const stack = reader.exists(stackPath) ? reader.read(stackPath) : undefined
  const skills = new Map(listProjectSkills(repoRoot, reader).map((path) => [path, reader.read(path)]))
  const frontend: string[] = []
  const backend: string[] = []
  const frameworks = new Set<string>()
  for (const path of selectStackSkills(stack, skills)) {
    const skill = reader.read(path)
    const id = skill.scalar('stack')
    const layer = skill.scalar('layer')
    if (layer !== 'backend') frontend.push(id)
    if (layer !== 'frontend') backend.push(id)
    if (isFramework(skill)) frameworks.add(id)
  }
  const specFiles = listMarkdownFiles(repoRoot, specRoot)
  return {
    frontend: [...new Set(frontend)],
    backend: [...new Set(backend)],
    faces: declaredProfiles(specFiles.filter((path) => path.endsWith('.face.md')), reader, skills),
    bundles: declaredProfiles(specFiles.filter((path) => path.endsWith('.bundle.md')), reader, skills),
    databaseStacks: databaseStacks(stack, frameworks),
  }
}

function isFramework(skill: MarkdownDocument): boolean {
  return skill.scalar('layer') === 'backend' && normalizeText(skill.section('Bindings').join('\n')) !== ''
}

function databaseStacks(stack: MarkdownDocument | undefined, frameworks: ReadonlySet<string>): Map<string, string> {
  const databases = new Map<string, string>()
  for (const [datastore, stackId] of readDatastores(stack).stacks) {
    if (!frameworks.has(stackId)) databases.set(datastore, stackId)
  }
  return databases
}

function declaredProfiles(paths: readonly string[], reader: MarkdownReader, skills: ReadonlyMap<string, MarkdownDocument>): Map<string, string[]> {
  const declared = new Map<string, string[]>()
  for (const path of paths) {
    const document = reader.read(path)
    const profiles = document.metadata.profiles
    if (!Array.isArray(profiles) || profiles.length === 0) continue
    const ids = selectProfileSkills(profiles.map(String), skills).map((skill) => reader.read(skill).scalar('stack'))
    declared.set(document.scalar('id') || declaredFallbackId(path), [...new Set(ids)])
  }
  return declared
}

function createReader(repoRoot: string): MarkdownReader {
  return {
    exists: (path) => statSync(resolve(repoRoot, path), { throwIfNoEntry: false })?.isFile() === true,
    read: (path) => new MarkdownDocument(readFileSync(resolve(repoRoot, path), 'utf8')),
  }
}

function declaredFallbackId(path: string): string {
  if (path.endsWith('.bundle.md')) return bundleNameId(path)
  return typedName(path)
}
