import type { ConversionLink } from '@/interfaces/conversion-link'
import { findWikilinks } from '@/kb/find-wikilinks'
import { parseLinks } from '@/kb/parse-links'

export function parseConversionLinks(text: string, from: string): ConversionLink[] {
  const wikilinks: ConversionLink[] = findWikilinks(text).map(({ inner, start, end }) => {
    const pipe = inner.indexOf('|')
    const target = (pipe === -1 ? inner : inner.slice(0, pipe)).replace(/\\$/, '')
    const alias = pipe === -1 ? null : inner.slice(pipe + 1)
    const written = writtenParts(target)
    const named = alias !== null && alias !== ''
    const text = named ? alias : convertedText(written)
    const unlinked = named ? alias : `${written.file}${written.anchor}`
    return { form: 'wiki', target, alias, text, written: inner, embed: false, unlinked, path: '', start, end }
  })
  const markdown: ConversionLink[] = parseLinks(text, from)
    .filter((link) => !wikilinks.some((wiki) => link.start < wiki.end && wiki.start < link.end))
    .map((link) => ({ ...link, start: link.embed ? link.start - 1 : link.start, form: 'md', alias: null, unlinked: link.written }))
  return [...wikilinks, ...markdown].sort((left, right) => left.start - right.start)
}

function writtenParts(target: string): { file: string, anchor: string } {
  const written = target.trim()
  const hash = written.indexOf('#')
  if (hash === -1) return { file: written, anchor: '' }
  return { file: written.slice(0, hash).trim(), anchor: written.slice(hash) }
}

function convertedText({ file, anchor }: { file: string, anchor: string }): string {
  if (file === '' && anchor !== '') return anchor.slice(1)
  return file.slice(file.lastIndexOf('/') + 1)
}
