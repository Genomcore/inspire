import type { CodeRange } from '@/interfaces/code-range'
import type { ScannedLink } from '@/interfaces/scanned-link'

export interface MarkdownScan {
  links: ScannedLink[]
  code: CodeRange[]
  frontmatterEnd: number
  wikilinksInCode: number
}
