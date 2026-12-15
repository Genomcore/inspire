import { claimOracle } from '@/contracts/claim-oracle'
import type { DerivationContext } from '@/contracts/derivation-context'
import type { MarkdownDocument } from '@/contracts/markdown-document'
import { parseHead } from '@/contracts/parse-head'
import { splitArguments } from '@/contracts/split-arguments'
import type { ContractHead } from '@/interfaces/contract-head'
import type { ClaimOracle } from '@/types/claim-oracle'

export function deriveConstraints(context: DerivationContext, doc: MarkdownDocument, section: string, name: string, prefix?: string): (ContractHead & { oracle: ClaimOracle })[] {
  const list = doc.constraints(section, name).list
  const tokens = splitArguments(list ?? '').filter(Boolean)
  const heads = tokens.map(parseHead)
  const constraints = heads.map((head) => ({ ...head, oracle: claimOracle(head.word, section) }))
  if (prefix !== undefined) {
    for (const [index, constraint] of constraints.entries()) {
      const raw = tokens[index] ?? ''
      const canonical = raw.includes('(') ? `${constraint.word}(${constraint.args.join(',')})` : constraint.word
      context.claim(`${prefix}/${name}/${constraint.word}`, constraint.oracle, canonical)
      if (constraint.word === 'references') {
        const ordering = section !== 'Fields' || constraints.some((entry) => entry.word === 'nonnull')
        context.require('entity', constraint.args.join('\u001e').replaceAll('::', '.'), ordering)
      }
    }
  }
  return constraints
}
