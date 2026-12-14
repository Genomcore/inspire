import type { ConversionLink } from '@/interfaces/conversion-link'
import type { LinkReading } from '@/interfaces/link-reading'
import type { ReadLink } from '@/interfaces/read-link'
import { reduceSpecLinks } from '@/kb/reduce-spec-links'
import { typedName } from '@/kb/typed-name'
import { parseConversionLinks } from '@/remap/parse-conversion-links'

export const preConversionReading: LinkReading = {
  links: (text, from, linkedId) => parseConversionLinks(text, from).map((link) => readLink(link, linkedId)),
  plainText: (text) => reduceSpecLinks(text).replace(/\[\[([^\]|]*)\|([^\]]*)\]\]/g, '$2').replace(/\[\[([^\]]*)\]\]/g, '$1'),
}

function readLink(link: ConversionLink, linkedId: (path: string) => string): ReadLink {
  if (link.form === 'md') {
    const id = linkedId(link.path)
    return { id, target: id, start: link.start }
  }
  const written = link.alias ?? link.target
  return { id: written.split('#')[0]?.trim() ?? '', target: targetId(link.target, written), start: link.start }
}

function targetId(target: string, written: string): string {
  const alias = written.split('|')[0] ?? ''
  const named = (alias.includes('::') ? alias : target).split('#')[0]?.trim() ?? ''
  const segment = named.slice(named.lastIndexOf('/') + 1).replace(/\.md$/, '')
  return typedName(`${segment}.md`).replaceAll('::', '.')
}
