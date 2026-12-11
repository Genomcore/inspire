import { listProjectSkills } from '@/contracts/list-project-skills'
import { readDatastores } from '@/contracts/read-datastores'
import type { DatastoreStack } from '@/interfaces/datastore-stack'
import type { MarkdownReader } from '@/interfaces/markdown-reader'

export function readDatastoreStack(repoRoot: string, kbRoot: string, reader: MarkdownReader): DatastoreStack {
  const stackPath = `${kbRoot}/00_bootstrap/stack.md`
  const stack = reader.exists(stackPath) ? reader.read(stackPath) : undefined
  const datastores = readDatastores(stack)
  const profiles = stack?.metadata.profiles
  const persisted = new Set<string>()
  if (datastores.stacks.size > 0) {
    for (const path of listProjectSkills(repoRoot, reader)) {
      const skill = reader.read(path)
      if (skill.hasSection('Persistence')) persisted.add(skill.scalar('stack'))
    }
  }
  return { ...datastores, profiles: new Set(Array.isArray(profiles) ? profiles.map(String) : []), persisted }
}
