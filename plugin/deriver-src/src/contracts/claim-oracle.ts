import type { ClaimOracle } from '@/types/claim-oracle'

const storeWords = ['unique', 'nonnull', 'default', 'references', 'immutable']
const fieldStoreWords = ['enum', 'min', 'max', 'len', 'pattern']

export function claimOracle(word: string, section: string): ClaimOracle {
  if (storeWords.includes(word)) return 'store'
  return section === 'Fields' && fieldStoreWords.includes(word) ? 'store' : 'test'
}
