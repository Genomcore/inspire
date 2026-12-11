import type { ScannedLink } from '@/interfaces/scanned-link'
import { scanMarkdown } from '@/kb/scan-markdown'

export function findWikilinks(text: string): ScannedLink[] {
  return scanMarkdown(text).links.filter((link) => link.form === 'wiki')
}
