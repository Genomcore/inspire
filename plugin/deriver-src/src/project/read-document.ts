import { MarkdownDocument } from '@/contracts/markdown-document'
import type { DocumentReading } from '@/interfaces/document-reading'

export function readDocument(source: string): DocumentReading {
  const document = new MarkdownDocument(source)
  const sections = document.sectionNames().map((name) => ({ name, text: document.section(name).join('\n') }))
  return { metadata: document.metadata, sections }
}
