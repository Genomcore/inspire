import { readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

import { MarkdownDocument } from '@/contracts/markdown-document'
import { readDatastores } from '@/contracts/read-datastores'
import type { ProjectStack } from '@/interfaces/project-stack'

export function readProjectStack(repoRoot: string, kbRoot: string): ProjectStack {
  const path = resolve(repoRoot, kbRoot, '00_bootstrap/stack.md')
  if (statSync(path, { throwIfNoEntry: false })?.isFile() !== true) return { found: false, sourceRoot: null, datastores: {}, defaultDatastore: '' }
  const stack = new MarkdownDocument(readFileSync(path, 'utf8'))
  const { stacks, defaultDatastore } = readDatastores(stack)
  return { found: true, sourceRoot: stack.metadata.source_root ?? null, datastores: Object.fromEntries(stacks), defaultDatastore }
}
