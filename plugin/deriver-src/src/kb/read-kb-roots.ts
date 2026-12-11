import { normalizeRoot } from '@/config/normalize-root'
import type { KbRoots } from '@/interfaces/kb-roots'

export function readKbRoots(env: Record<string, string | undefined> = process.env): KbRoots {
  const kbRoot = normalizeRoot(env.SDD_KB_ROOT || 'inspire_kb')
  const specRoot = normalizeRoot(env.SDD_SPEC_ROOT || `${kbRoot}/01_spec`)
  return { kbRoot, specRoot }
}
