import { deriveContract } from '@/contracts/derive-contract'
import { fingerprintPayload } from '@/contracts/fingerprint-payload'
import type { LinkReading } from '@/interfaces/link-reading'
import type { ScreenClaim } from '@/interfaces/screen-claim'
import { findFrontier } from '@/planner/find-frontier'

interface PayloadPart {
  value: string
  names: 'screen' | 'outcome' | 'nothing'
}

interface ScreenBindings {
  dispatches?: { key?: unknown, action?: unknown, trigger?: unknown, on_success?: unknown, on_error?: unknown }[]
  navigation?: { key?: unknown, target?: unknown, trigger?: unknown }[]
}

export function deriveScreenClaims(
  repoRoot: string,
  specRoot: string,
  aliases: ReadonlyMap<string, string>,
  env: Record<string, string | undefined>,
  reading: LinkReading,
): { claims: ScreenClaim[], refused: string[] } {
  const reverse = reverseAliases(aliases)
  const claims: ScreenClaim[] = []
  const refused: string[] = []
  for (const candidate of findFrontier(repoRoot, specRoot, false)) {
    if (candidate.kind !== 'screen') continue
    const contract = deriveContract(repoRoot, 'screen', candidate.path, true, env, reading)
    if (contract.refused !== undefined) {
      refused.push(candidate.path)
      continue
    }
    const id = contract.unit.id
    const oldId = reverse.get(id)
    const payloads = currentPayloads(id, contract.bindings as ScreenBindings | undefined)
    for (const claim of contract.claims ?? []) {
      const previousId = typeof oldId === 'string' ? `${oldId}${claim.id.slice(id.length)}` : claim.id
      const parts = payloads.get(claim.id)
      const previous = parts === undefined ? claim.fingerprint : previousFingerprint(parts, claim.fingerprint, reverse)
      claims.push({ id: claim.id, previousId, fingerprint: claim.fingerprint, previousFingerprint: previous })
    }
  }
  return { claims, refused }
}

function reverseAliases(aliases: ReadonlyMap<string, string>): Map<string, string | null> {
  const reverse = new Map<string, string | null>()
  for (const [oldId, newId] of aliases) reverse.set(newId, reverse.has(newId) ? null : oldId)
  return reverse
}

function currentPayloads(id: string, bindings: ScreenBindings | undefined): Map<string, PayloadPart[]> {
  const payloads = new Map<string, PayloadPart[]>()
  for (const row of bindings?.navigation ?? []) {
    payloads.set(`${id}/nav/${text(row.key)}`, [{ value: text(row.target), names: 'screen' }, { value: text(row.trigger), names: 'nothing' }])
  }
  for (const row of bindings?.dispatches ?? []) {
    payloads.set(`${id}/dispatch/${text(row.key)}`, [
      { value: text(row.action), names: 'nothing' },
      { value: text(row.trigger), names: 'nothing' },
      { value: text(row.on_success), names: 'outcome' },
      { value: text(row.on_error), names: 'outcome' },
    ])
  }
  return payloads
}

function previousFingerprint(payload: readonly PayloadPart[], current: string, reverse: ReadonlyMap<string, string | null>): string | null {
  if (fingerprintPayload(payload.map((part) => part.value)) !== current) return null
  const previous: string[] = []
  for (const part of payload) {
    const value = previousValue(part, reverse)
    if (value === null) return null
    previous.push(value)
  }
  return fingerprintPayload(previous)
}

function previousValue(part: PayloadPart, reverse: ReadonlyMap<string, string | null>): string | null {
  if (part.names === 'nothing') return part.value
  const prefix = part.names === 'outcome' ? 'nav:' : ''
  if (!part.value.startsWith(prefix)) return part.value
  const screen = part.value.slice(prefix.length)
  if (!reverse.has(screen)) return part.value
  const oldScreen = reverse.get(screen)
  return typeof oldScreen === 'string' ? `${prefix}${oldScreen}` : null
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}
