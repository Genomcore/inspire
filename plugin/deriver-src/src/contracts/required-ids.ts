import type { DerivationContext } from '@/contracts/derivation-context'
import { linkId } from '@/contracts/link-id'

export function requiredIds(context: DerivationContext, path: string, requires: unknown): string[] {
  if (!Array.isArray(requires)) return []
  return requires.filter((dependency): dependency is string => typeof dependency === 'string' && dependency !== '').map((dependency) => linkId(context, path, dependency).replaceAll('::', '.'))
}
