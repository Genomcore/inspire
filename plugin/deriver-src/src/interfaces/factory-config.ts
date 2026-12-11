import type { SpecStrictness } from '@/types/spec-strictness'

export interface FactoryConfig {
  kbRoot: string
  specRoot: string
  model?: string
  handoffModel?: string | undefined
  reviewModel?: string | undefined
  subagentModels: string[]
  concurrency: number
  checkConcurrency: number
  maxTries: number
  checks: boolean
  specStrictness: SpecStrictness
  specMaxRevisions: number
  specClassifierModel?: string | undefined
  baseBranch: string | null
  viewerPort?: number
  sandbox?: {
    memory: string
  }
}
