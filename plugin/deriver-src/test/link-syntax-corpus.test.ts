import { expect, test } from 'bun:test'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

import { findWikilinks } from '@/kb/find-wikilinks'
import { listKbMarkdown } from '@/kb/list-kb-markdown'
import { parseLinks } from '@/kb/parse-links'
import { scanMarkdown } from '@/kb/scan-markdown'

interface ExpectedLink { line: number, form: 'md' | 'embed' | 'wiki', target: string, text: string }
interface ExpectedCode { kind: string, from: number, to: number, text?: string }
interface ResolvedLink extends ExpectedLink { file: string, resolved: string | null }

const corpus = resolve(import.meta.dir, 'fixtures/link-syntax')
const cases = readdirSync(join(corpus, 'cases')).filter((name) => name.endsWith('.md')).map((name) => name.slice(0, -'.md'.length)).sort()

test('holds every case of the corpus', () => {
  expect(cases.length).toBe(56)
})

test.each(cases)('agrees with the spec reader on %s', (name) => {
  const source = readFileSync(join(corpus, 'cases', `${name}.md`), 'utf8')
  const expected = JSON.parse(readFileSync(join(corpus, 'cases', `${name}.json`), 'utf8')) as { links: ExpectedLink[], code: ExpectedCode[] }
  const scan = scanMarkdown(source)
  expect(scan.links.map(({ line, form, target, text }) => ({ line, form, target, text }))).toEqual(expected.links)
  expect(scan.code.map(({ kind, from, to, text }) => (kind === 'fence' ? { kind, from, to } : { kind, from, to, text })) as ExpectedCode[]).toEqual(expected.code)
  const markdown = expected.links.filter((link) => link.form !== 'wiki')
  expect(parseLinks(source, 'kb/x.md').map(({ target, text }) => ({ target, text }))).toEqual(markdown.map(({ target, text }) => ({ target, text })))
  expect(findWikilinks(source).map((link) => link.target)).toEqual(expected.links.filter((link) => link.form === 'wiki').map((link) => link.target))
})

test('checks the files and resolves the links of the resolution tree as the spec reader does', () => {
  const repo = join(corpus, 'resolve/repo')
  const expected = JSON.parse(readFileSync(join(corpus, 'resolve/expected.json'), 'utf8')) as { files: string[], links: ResolvedLink[] }
  const files = listKbMarkdown(repo, ['inspire_kb'])
  expect(files).toEqual(expected.files)
  const links: ResolvedLink[] = []
  for (const file of files) {
    const source = readFileSync(join(repo, file), 'utf8')
    const paths = parseLinks(source, file).map((link) => link.path)
    let markdown = 0
    for (const { line, form, target, text } of scanMarkdown(source).links) {
      let resolved: string | null = null
      if (form !== 'wiki') {
        const path = paths[markdown++] ?? ''
        resolved = existsSync(join(repo, path)) ? path : null
      }
      links.push({ line, form, target, text, file, resolved })
    }
  }
  expect(links).toEqual(expected.links)
})
