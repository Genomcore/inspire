import type { MarkdownDocument } from '@/contracts/markdown-document'

const ownerMarker = '**Guard owner:**'

export function readGuardOwners(profile: MarkdownDocument): string[] {
  const owners: string[] = []
  for (const line of profile.visibleSection('Bindings')) {
    if (!line.startsWith(ownerMarker)) continue
    const rest = line.slice(ownerMarker.length).trim()
    const quoted = /`([^`]*)`/.exec(rest)?.[1]
    const owner = (quoted ?? rest).trim().replaceAll('::', '.')
    owners.push(owner)
  }
  return owners
}
