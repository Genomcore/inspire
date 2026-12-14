import { existsSync, readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'

import { projectSkillsRoot } from '@/config/project-skills-root'
import { MarkdownDocument } from '@/contracts/markdown-document'
import type { ConversionLink } from '@/interfaces/conversion-link'
import { listMarkdownFiles } from '@/kb/list-markdown-files'
import { readScreenIdMap } from '@/kb/read-screen-id-map'
import { compareText } from '@/planner/compare-text'

const typedNames = /\.(module|feature|entity|action|bundle|face|screen|process|component|layout|pattern)$/

export class LinkResolver {
  private readonly ids = new Map<string, string>()
  private readonly index = new Map<string, string>()

  constructor(private readonly root: string, kbRoot: string, specRoot: string) {
    const files = [...new Set([kbRoot, specRoot, projectSkillsRoot].flatMap((directory) => listMarkdownFiles(root, directory)))].sort(compareText)
    for (const path of files) {
      const declared = new MarkdownDocument(readFileSync(resolve(root, path), 'utf8')).scalar('id')
      this.ids.set(path, declared === '' ? derivedId(path) : declared)
      if (path.endsWith('.action.md')) this.add('A', declared, path)
      if (path.endsWith('.entity.md')) this.add('E', declared.replaceAll('::', '.'), path)
      if (path.endsWith('.screen.md')) this.add('S', declared, path)
      const name = basename(path, '.md')
      this.add('N', name, path)
      if (name.endsWith('.adr.rationale')) this.add('N', `adr-${name.slice(0, -'.adr.rationale'.length)}.rationale`, path)
      else if (name.endsWith('.adr')) this.add('N', `adr-${name.slice(0, -'.adr'.length)}`, path)
      else if (typedNames.test(name)) this.add('N', name.replace(typedNames, ''), path)
    }
    for (const [oldId, newId] of readScreenIdMap(root, specRoot)) this.add('M', oldId, newId)
  }

  id(link: ConversionLink): string {
    const path = this.path(link)
    if (path === undefined) return ''
    return (this.ids.get(path) ?? derivedId(path)).replaceAll('::', '.')
  }

  path(link: ConversionLink): string | undefined {
    return link.form === 'md' ? this.markdownTarget(link.path) : this.wikiTarget(link.target)
  }

  private markdownTarget(path: string): string | undefined {
    return existsSync(resolve(this.root, path)) ? path : undefined
  }

  private wikiTarget(written: string): string | undefined {
    let target = written.split('#')[0] ?? ''
    if (target.includes('/')) target = target.slice(target.lastIndexOf('/') + 1).replace(/\.md$/, '')
    if (target === '') return undefined
    let found: string | undefined
    if (target.includes('::')) found = this.lookup('A', target) ?? this.lookup('E', target.replaceAll('::', '.'))
    else if (target.includes('.')) found = this.lookup('A', target.replaceAll('.', '::')) ?? this.lookup('E', target) ?? this.lookup('N', target)
    if (found !== undefined) return found
    const moved = this.lookup('M', target)
    const screen = this.lookup('S', target) ?? (moved === undefined ? undefined : this.lookup('S', moved))
    return screen ?? this.lookup('N', target)
  }

  private add(kind: string, key: string, path: string): void {
    const entry = `${kind}\u001f${key}`
    if (key !== '' && !this.index.has(entry)) this.index.set(entry, path)
  }

  private lookup(kind: string, key: string): string | undefined {
    return this.index.get(`${kind}\u001f${key}`)
  }
}

function derivedId(path: string): string {
  const name = basename(path, '.md')
  if (name.endsWith('.adr.rationale')) return `adr-${name.slice(0, -'.adr.rationale'.length)}.rationale`
  if (name.endsWith('.adr')) return `adr-${name.slice(0, -'.adr'.length)}`
  if (name.endsWith('.template')) return name
  return name.includes('.') ? name.slice(0, name.lastIndexOf('.')) : name
}
