import { claimOracle } from '@/contracts/claim-oracle'
import type { DerivationContext } from '@/contracts/derivation-context'
import type { MarkdownDocument } from '@/contracts/markdown-document'
import type { ContractEntry } from '@/interfaces/contract-entry'
import type { ClaimOracle } from '@/types/claim-oracle'

export function deriveEntries(context: DerivationContext, doc: MarkdownDocument, section: string, prefix: string): (Omit<ContractEntry, 'rawHead'> & { oracle: ClaimOracle })[] {
  return doc.entries(section, section === 'Behavior').filter((entry) => entry.key !== '').map(({ key, head, prose, rawHead }) => {
    const oracle = claimOracle(head?.word ?? '', section)
    const canonical = head === null ? '' : rawHead.includes('(') ? `${head.word}(${head.args.join(',')})` : head.word
    context.claim(`${prefix}/${key}`, oracle, canonical, prose)
    return { key, head, prose, oracle }
  })
}
