import type { LinkReading } from '@/interfaces/link-reading'
import { isSpecFile } from '@/kb/is-spec-file'
import { renderLinks } from '@/kb/render-links'
import type { LinkResolver } from '@/remap/link-resolver'
import { parseConversionLinks } from '@/remap/parse-conversion-links'
import { preConversionReading } from '@/remap/pre-conversion-reading'

export function conversionTextReading(resolver: LinkResolver): LinkReading {
  return {
    links: preConversionReading.links,
    plainText: (text) => renderLinks(text, parseConversionLinks(text, ''), (link, written) => {
      const path = resolver.path(link)
      if (path === undefined) return link.unlinked
      if (!isSpecFile(path)) return written
      return link.embed ? `!${link.text}` : link.text
    }),
  }
}
