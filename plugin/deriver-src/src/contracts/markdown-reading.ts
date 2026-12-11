import type { LinkReading } from '@/interfaces/link-reading'
import { parseLinks } from '@/kb/parse-links'
import { reduceSpecLinks } from '@/kb/reduce-spec-links'

export const markdownReading: LinkReading = {
  links: (text, from, linkedId) => parseLinks(text, from).map((link) => {
    const id = linkedId(link.path)
    return { id, target: id, start: link.start }
  }),
  plainText: reduceSpecLinks,
}
