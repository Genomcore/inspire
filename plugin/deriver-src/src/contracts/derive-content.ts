import type { DerivationContext } from '@/contracts/derivation-context'
import { deriveBundle } from '@/contracts/derive-bundle'
import { deriveCatalog } from '@/contracts/derive-catalog'
import { deriveDomain } from '@/contracts/derive-domain'
import { deriveLayout } from '@/contracts/derive-layout'
import { deriveProcess } from '@/contracts/derive-process'
import { deriveScreen } from '@/contracts/derive-screen'
import { deriveStore } from '@/contracts/derive-store'

export function deriveContent(context: DerivationContext): Record<string, unknown> {
  const kind = context.unit.kind
  if (kind === 'entity' || kind === 'action') return deriveDomain(context)
  if (kind === 'screen') return deriveScreen(context)
  if (kind === 'layout') return deriveLayout(context)
  if (kind === 'bundle') return deriveBundle(context)
  if (kind === 'process') return deriveProcess(context)
  if (kind === 'store') return deriveStore(context)
  return deriveCatalog(context)
}
