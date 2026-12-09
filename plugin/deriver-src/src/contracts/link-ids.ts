import type { DerivationContext } from '@/contracts/derivation-context'

export function linkIds(context: DerivationContext, from: string, text: string): string[] {
  return context.links(text, from).map((link) => link.id)
}
