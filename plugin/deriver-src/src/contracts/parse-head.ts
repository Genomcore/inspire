import type { ContractHead } from '@/interfaces/contract-head'
import { normalizeText } from '@/contracts/normalize-text'
import { splitArguments } from '@/contracts/split-arguments'

export function parseHead(source: string): ContractHead {
  const opening = source.indexOf('(')
  const word = opening < 0 ? source : source.slice(0, opening)
  const args = opening < 0 || !source.endsWith(')') ? [] : splitArguments(source.slice(opening + 1, -1)).map(normalizeText)
  return { word, args }
}
