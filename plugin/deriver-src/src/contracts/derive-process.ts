import type { DerivationContext } from '@/contracts/derivation-context'
import { normalizeText } from '@/contracts/normalize-text'

const stepEntry = /^`?(B\d+)`?\s*(?::|—|-)?\s*(.*)$/
const noEntry = /^none\.?$/i
const actionId = /^[^.]+\.[^.]+\.[^.]+$/
const storeKey = /(?:before|after|set|clear) store `[^`]+`/
const runsValues = new Set(['once per tab', 'once per device'])

export function deriveProcess(context: DerivationContext): Record<string, unknown> {
  const { document: doc, unit } = context
  const trigger = doc.prose('Trigger')
  if (!trigger) context.refuse('DR-P1', 'process has no trigger: `## Trigger` is absent or empty')
  for (const action of linkedIds(context, doc.section('Requires').join('\n')).filter(isActionId)) context.require('action', action)
  context.claim(`${unit.id}/trigger`, 'test', trigger)
  const face = faceOf(context)
  const runs = runsOf(context, face)
  if (runs) context.claim(`${unit.id}/runs`, 'test', runs)
  const before = sequence(context, 'Before')
  const behavior: { key: string, head: null, prose: string, oracle: 'test' }[] = []
  const steps = doc.bullets('Behaviour')
  for (const item of steps) {
    const match = stepEntry.exec(item)
    if (match === null) continue
    const key = match[1] ?? ''
    const prose = readableText(context, match[2] ?? '')
    context.claim(`${unit.id}/step/${key}`, 'test', '', prose)
    behavior.push({ key, head: null, prose, oracle: 'test' })
  }
  if (face) requireFaceUnits(context, face, trigger, steps)
  const after = sequence(context, 'After')
  return { purpose: doc.prose('Purpose'), trigger, ...(runs ? { runs } : {}), before, behavior, after, affects: linkedIds(context, doc.section('Affects').join('\n')) }
}

function faceOf(context: DerivationContext): string {
  const scope = context.unit.id.split('.')[0] ?? ''
  return context.faceIds().has(scope) ? scope : ''
}

function runsOf(context: DerivationContext, face: string): string {
  const written = context.document.prose('Runs')
  if (!written) return ''
  const runs = normalizeText(written.replaceAll('`', '')).replace(/\.$/, '')
  if (!face) context.refuse('DR-P3', 'process has `## Runs`, which only a process scoped to a face has')
  else if (!runsValues.has(runs)) context.refuse('DR-P3', `\`## Runs\` is \`${runs}\` — \`once per tab\` or \`once per device\``)
  return runs
}

function requireFaceUnits(context: DerivationContext, face: string, trigger: string, steps: string[]): void {
  if (storeKey.test(trigger) || steps.some((step) => storeKey.test(step))) context.require('store', face)
  for (const link of context.links(steps.join('\n'))) {
    const screen = context.resolveScreen(link.target)
    if (screen !== undefined) context.require('screen', screen)
    else if (context.catalogPath(link.target, ['component']) !== undefined) context.require('component', link.target)
  }
}

function sequence(context: DerivationContext, section: 'Before' | 'After'): { action: string, prose: string }[] {
  const { document: doc, unit } = context
  const entries: { action: string, prose: string }[] = []
  for (const item of doc.bullets(section)) {
    if (noEntry.test(item.replaceAll('`', '').trim())) continue
    const action = linkedIds(context, item).find(isActionId)
    if (action === undefined) {
      context.refuse('DR-P2', `a \`## ${section}\` entry links no action: \`${item}\``)
      continue
    }
    if (entries.some((entry) => entry.action === action)) {
      context.refuse('DR-P2', `\`## ${section}\` links \`${action}\` twice, so its two entries can never be told apart`)
      continue
    }
    const prose = readableText(context, item)
    const earlier = entries.map((entry) => entry.action).join(',')
    context.require('action', action)
    context.claim(`${unit.id}/${section.toLowerCase()}/${action}`, 'test', action, earlier, prose)
    entries.push({ action, prose })
  }
  return entries
}

function linkedIds(context: DerivationContext, text: string): string[] {
  return context.links(text).map((link) => link.target).filter((id) => id !== '')
}

function isActionId(id: string): boolean {
  return actionId.test(id)
}

function readableText(context: DerivationContext, text: string): string {
  return normalizeText(context.reading.plainText(text))
}
