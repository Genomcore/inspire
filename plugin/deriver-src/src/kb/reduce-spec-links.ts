import { isSpecFile } from '@/kb/is-spec-file'
import { parseLinks } from '@/kb/parse-links'
import { renderLinks } from '@/kb/render-links'

export function reduceSpecLinks(text: string): string {
  return renderLinks(text, parseLinks(text, ''), (link, written) => isSpecFile(link.path) ? link.text : written)
}
