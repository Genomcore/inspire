import type { MarkdownDocument } from '@/contracts/markdown-document'

export interface MarkdownReader {
  exists(path: string): boolean
  read(path: string): MarkdownDocument
}
