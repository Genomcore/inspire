import type { ClaimOracle } from '@/types/claim-oracle'

export interface Claim {
  id: string
  oracle: ClaimOracle
  fingerprint: string
}
