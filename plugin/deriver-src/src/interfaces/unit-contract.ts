import type { Claim } from '@/interfaces/claim'
import type { ContractIdentity } from '@/interfaces/contract-identity'
import type { ContractRefusal } from '@/interfaces/contract-refusal'
import type { Unit } from '@/interfaces/unit'

export interface UnitContract {
  schema: 'inspire.derived-contract/1'
  unit: ContractIdentity
  claims?: Claim[]
  requires?: Unit['requires']
  refused?: ContractRefusal[]
  [key: string]: unknown
}
