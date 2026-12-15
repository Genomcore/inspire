import type { FeatureCriterion } from '@/interfaces/feature-criterion'

export interface FeatureReading {
  id: string
  title: string
  path: string
  priority: string | null
  state: string | null
  criteria: FeatureCriterion[]
  untraceable: number[]
}
