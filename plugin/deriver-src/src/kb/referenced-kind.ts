import { basename } from 'node:path'

import type { UnitKind } from '@/types/unit-kind'

const unitExtensions: readonly UnitKind[] = ['entity', 'action', 'screen', 'component', 'pattern', 'layout', 'bundle', 'process', 'store']

export function referencedKind(path: string): UnitKind | null {
  const name = basename(path)
  return unitExtensions.find((kind) => name.endsWith(`.${kind}.md`)) ?? null
}
