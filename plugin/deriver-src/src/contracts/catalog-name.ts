import { typedName } from '@/kb/typed-name'

export function catalogName(link: string): string {
  const target = link.split('#')[0]?.trim() ?? ''
  const segment = target.slice(target.lastIndexOf('/') + 1)
  return typedName(segment.endsWith('.md') ? segment : `${segment}.md`)
}
