import { listMarkdownFiles } from '@/kb/list-markdown-files'

export function listKbMarkdown(repoRoot: string, roots: readonly string[]): string[] {
  const files = new Set(roots.flatMap((root) => listMarkdownFiles(repoRoot, root)))
  return [...files]
    .filter((path) => !path.endsWith('.template.md') && !path.split('/').includes('_migration'))
    .sort((left, right) => Buffer.compare(Buffer.from(left), Buffer.from(right)))
}
