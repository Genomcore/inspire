import { normalizeText } from '@/contracts/normalize-text'

const noOutcome = new Set(['', '-', '—', '–', 'n/a', 'none'])

export function outcomeParts(cell: string): string[] {
  const value = normalizeText(cell)
  if (noOutcome.has(value)) return []
  return value.split('; ').map(normalizeText).filter((part) => !noOutcome.has(part))
}
