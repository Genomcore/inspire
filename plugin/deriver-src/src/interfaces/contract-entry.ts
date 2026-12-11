import type { ContractHead } from '@/interfaces/contract-head'

export interface ContractEntry {
  key: string
  head: ContractHead | null
  prose: string
  rawHead: string
}
