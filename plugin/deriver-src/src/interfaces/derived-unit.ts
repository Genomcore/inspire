import type { Claim } from '@/interfaces/claim'
import type { Refusal } from '@/interfaces/refusal'
import type { Unit } from '@/interfaces/unit'

export interface DerivedUnit {
  unit: Unit
  claims: Pick<Claim, 'id' | 'fingerprint'>[]
  embeddedIn?: string
  runRefusals?: Refusal[]
}
