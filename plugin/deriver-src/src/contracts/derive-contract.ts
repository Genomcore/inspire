import { DerivationContext } from '@/contracts/derivation-context'
import { deriveContent } from '@/contracts/derive-content'
import { deriveGuardOwner } from '@/contracts/derive-guard-owner'
import { markdownReading } from '@/contracts/markdown-reading'
import type { LinkReading } from '@/interfaces/link-reading'
import type { UnitContract } from '@/interfaces/unit-contract'
import { compareText } from '@/planner/compare-text'
import type { UnitKind } from '@/types/unit-kind'

export function deriveContract(repoRoot: string, kind: UnitKind, target: string, byFile = false, env: Record<string, string | undefined> = process.env, reading: LinkReading = markdownReading): UnitContract {
  const context = new DerivationContext(repoRoot, kind, target, byFile, env, reading)
  const content = deriveContent(context)
  const guardOwner = deriveGuardOwner(context)
  const { unit, refused, claims } = context
  if (refused.length) return { schema: 'inspire.derived-contract/1', unit, refused: refused.sort((left, right) => compareText(JSON.stringify(left), JSON.stringify(right))) }
  const requires = [...context.requirements.values()].sort((left, right) => compareText(`${left.kind}\u001f${left.id}`, `${right.kind}\u001f${right.id}`))
  const contract: UnitContract = { schema: 'inspire.derived-contract/1', unit, ...content, requires, claims }
  if (guardOwner !== undefined) contract['guard_owner'] = guardOwner
  return contract
}
