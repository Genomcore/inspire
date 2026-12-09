import type { KbUnit } from '@/interfaces/kb-unit'
import type { Requirement } from '@/interfaces/requirement'

export function missingUnit(requirement: Requirement): KbUnit {
  return { kind: requirement.kind, id: requirement.id, path: '', module: null, face: null, population: null, datastore: null, profiles: [], requires: [], claims: 0, referenced_by: [], lifecycle: 'missing', missing: true, diagnostics: [] }
}
