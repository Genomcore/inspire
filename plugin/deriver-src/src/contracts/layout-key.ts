import { normalizeText } from '@/contracts/normalize-text'

export function layoutKey(cell: string): string {
  return normalizeText(cell.replaceAll('`', '')).replaceAll(' ', '-')
}
