import { MarkdownDocument } from '@/contracts/markdown-document'
import { selectStackSkills } from '@/contracts/select-stack-skills'

export function selectSourceSkills(stack: string | null, skills: Record<string, string>): string[] {
  const documents = new Map(Object.entries(skills).map(([path, source]) => [path, new MarkdownDocument(source)]))
  return selectStackSkills(stack === null ? undefined : new MarkdownDocument(stack), documents)
}
