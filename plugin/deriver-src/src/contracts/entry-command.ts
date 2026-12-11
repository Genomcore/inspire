import { normalizeText } from '@/contracts/normalize-text'

const afterLink = /\]\((?:<[^>]*>|[^)]*)\)(.*)$/

export function entryCommand(entry: string): string {
  const rest = afterLink.exec(entry)?.[1] ?? ''
  const words = rest.replaceAll('`', '').replace(/^\s*(?:—|–|-|:)?\s*/, '')
  return normalizeText(words)
}
