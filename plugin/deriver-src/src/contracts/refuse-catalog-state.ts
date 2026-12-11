import type { DerivationContext } from '@/contracts/derivation-context'

export function refuseCatalogState(context: DerivationContext): void {
  const state = context.unit.state ?? ''
  if (state === 'implemented' || state === 'to-extract') return
  const reason = state
    ? `\`**State:** ${state}\` is outside the closed pair \`implemented\` | \`to-extract\``
    : 'the entry declares no `**State:**` line, so nothing says whether its code exists yet'
  context.refuse('DR-C1', reason)
}
