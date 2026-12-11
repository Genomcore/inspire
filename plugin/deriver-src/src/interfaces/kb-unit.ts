import type { Unit } from '@/interfaces/unit'

export interface KbUnit extends Unit {
  referenced_by: string[]
  lifecycle: string
  missing: boolean
  diagnostics: string[]
}
