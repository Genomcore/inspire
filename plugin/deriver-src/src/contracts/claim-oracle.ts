import type { ClaimOracle } from '@/types/claim-oracle'

export function claimOracle(word: string): ClaimOracle {
  return ['unique', 'nonnull', 'default', 'references', 'immutable'].includes(word) ? 'store' : 'test'
}
