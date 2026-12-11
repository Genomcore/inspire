import type { DerivationContext } from '@/contracts/derivation-context'

export function linkId(context: DerivationContext, from: string, source: string): string {
  const link = context.links(source, from)[0]
  if (link !== undefined) return link.id
  return source.split('#')[0]?.trim() ?? ''
}
