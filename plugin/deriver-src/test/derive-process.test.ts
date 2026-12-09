import { afterEach, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { deriveContract } from '@/contracts/derive-contract'
import { findFrontier } from '@/planner/find-frontier'
import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'kb', SDD_SPEC_ROOT: 'kb/01_spec' }
const processPath = 'kb/01_spec/_modules/billing/_processes/nightly-close.process.md'
const domain = 'kb/01_spec/_modules/billing/_domain'
const fingerprint = (...parts: string[]): string => `sha256:${createHash('sha256').update(parts.join('\u001e')).digest('hex')}`

const descriptors = Object.fromEntries([
  ['invoice/invoice.close.action.md', 'billing::invoice::close'],
  ['invoice/invoice.list.action.md', 'billing::invoice::list'],
  ['ledger/ledger.lock.action.md', 'billing::ledger::lock'],
  ['ledger/ledger.unlock.action.md', 'billing::ledger::unlock'],
  ['invoice/invoice.entity.md', 'billing::invoice'],
].map(([path = '', id = '']) => [`${domain}/${path}`, `---\nid: ${id}\nlifecycle: draft\n---\n`]))

const link = (text: string, path: string): string => `[${text}](../_domain/${path})`
const close = link('billing::invoice::close', 'invoice/invoice.close.action.md')
const list = link('billing::invoice::list', 'invoice/invoice.list.action.md')
const lock = link('billing::ledger::lock', 'ledger/ledger.lock.action.md')
const unlock = link('billing::ledger::unlock', 'ledger/ledger.unlock.action.md')
const invoice = link('billing::invoice', 'invoice/invoice.entity.md')

const process = (sections: Partial<Record<'Trigger' | 'Requires' | 'Before' | 'Behaviour' | 'After' | 'Affects', string>>): string => {
  const body = Object.entries(sections).map(([name, text]) => `## ${name}\n\n${text}\n`).join('\n')
  return `---\nid: billing.nightly-close\nlifecycle: accepted\n---\n\n# Process: Nightly close\n\nClose the day's invoices.\n\n${body}`
}

const complete = process({
  Trigger: 'Every night at 02:00 UTC.',
  Requires: `- ${close}\n- ${list}`,
  Before: `- ${lock} so nothing is posted meanwhile\n- ${list} the overdue ones`,
  Behaviour: '- B1: close every overdue invoice.\n- B2: report the count.',
  After: `- ${unlock}`,
  Affects: `- ${invoice}`,
})

const derive = async (body: string) => deriveContract(await plannerProjects.create({ ...descriptors, [processPath]: body }), 'process', 'billing.nightly-close', false, environment)

test('a process claims its trigger, each before entry, each step and each after entry, in that order', async () => {
  const contract = await derive(complete)
  expect(contract.refused).toBeUndefined()
  expect(contract.unit).toEqual({ kind: 'process', id: 'billing.nightly-close', path: processPath, lifecycle: 'accepted' })
  expect(contract.claims).toEqual([
    { id: 'billing.nightly-close/trigger', oracle: 'test', fingerprint: fingerprint('Every night at 02:00 UTC.') },
    { id: 'billing.nightly-close/before/billing.ledger.lock', oracle: 'test', fingerprint: fingerprint('billing.ledger.lock', '', 'billing::ledger::lock so nothing is posted meanwhile') },
    { id: 'billing.nightly-close/before/billing.invoice.list', oracle: 'test', fingerprint: fingerprint('billing.invoice.list', 'billing.ledger.lock', 'billing::invoice::list the overdue ones') },
    { id: 'billing.nightly-close/step/B1', oracle: 'test', fingerprint: fingerprint('close every overdue invoice.') },
    { id: 'billing.nightly-close/step/B2', oracle: 'test', fingerprint: fingerprint('report the count.') },
    { id: 'billing.nightly-close/after/billing.ledger.unlock', oracle: 'test', fingerprint: fingerprint('billing.ledger.unlock', '', 'billing::ledger::unlock') },
  ])
  expect(contract.requires).toEqual(['billing.invoice.close', 'billing.invoice.list', 'billing.ledger.lock', 'billing.ledger.unlock'].map((id) => ({ kind: 'action', id, ordering: true })))
  expect(contract.affects).toEqual(['billing.invoice'])
  expect(contract.trigger).toBe('Every night at 02:00 UTC.')
})

test('reordering the before entries moves their claims, so their order is tested', async () => {
  const swapped = complete.replace(
    `- ${lock} so nothing is posted meanwhile\n- ${list} the overdue ones`,
    `- ${list} the overdue ones\n- ${lock} so nothing is posted meanwhile`,
  )
  const first = await derive(complete)
  const second = await derive(swapped)
  const before = (claims: typeof first.claims) => (claims ?? []).filter((claim) => claim.id.includes('/before/'))
  expect(before(second.claims).map((claim) => claim.id)).toEqual(['billing.nightly-close/before/billing.invoice.list', 'billing.nightly-close/before/billing.ledger.lock'])
  expect(before(second.claims).map((claim) => claim.fingerprint)).not.toEqual(before(first.claims).map((claim) => claim.fingerprint))
})

test('makes no claim for an empty before or after section and none for requires or affects', async () => {
  const contract = await derive(process({ Trigger: 'Start-up.', Requires: `- ${close}`, Before: '- `None.`', Behaviour: '- B1: close.', After: 'None.', Affects: `- ${invoice}` }))
  expect(contract.claims?.map((claim) => claim.id)).toEqual(['billing.nightly-close/trigger', 'billing.nightly-close/step/B1'])
})

test.each([
  ['no trigger', process({ Requires: `- ${close}` }), 'DR-P1'],
  ['an empty trigger', process({ Trigger: '<!-- what starts it -->' }), 'DR-P1'],
  ['a before entry with no action', process({ Trigger: 'Start-up.', Before: '- warm the cache' }), 'DR-P2'],
  ['an after entry linking an entity', process({ Trigger: 'Start-up.', After: `- ${invoice}` }), 'DR-P2'],
  ['a repeated after action', process({ Trigger: 'Start-up.', After: `- ${unlock}\n- ${unlock} again` }), 'DR-P2'],
])('refuses a process with %s', async (_name, body, refusal) => {
  const contract = await derive(body)
  expect(contract.claims).toBeUndefined()
  expect([...new Set(contract.refused?.map((entry) => entry.class))]).toEqual([refusal])
})

test('an accepted process and an accepted bundle join the frontier, and a face never does', async () => {
  const root = await plannerProjects.create({
    [processPath]: complete,
    'kb/01_spec/_processes/warm-up.process.md': '---\nid: global.warm-up\nlifecycle: draft\n---\n',
    'kb/01_spec/_bundles/api.bundle.md': '---\nid: api\nlifecycle: accepted\n---\n',
    'kb/01_spec/_faces/portal/portal.face.md': '---\nid: portal\nlifecycle: accepted\n---\n',
  })
  expect(findFrontier(root, 'kb/01_spec')).toEqual([
    { kind: 'bundle', path: 'kb/01_spec/_bundles/api.bundle.md' },
    { kind: 'process', path: processPath },
  ])
})

test('a process step reduces a Markdown link to a specification file to its text, and keeps one in a code span or to any other file', async () => {
  const contract = await derive(process({
    Trigger: 'Start-up, per [the close decision](../../../_adr/close.adr.md).',
    Behaviour: `- B1: emit \`${close}\` per [the close decision](../../../_adr/close.adr.md) and [guide](../README.md).`,
  }))
  expect(contract.trigger).toBe('Start-up, per the close decision.')
  expect(contract.behavior).toEqual([{ key: 'B1', head: null, prose: `emit \`${close}\` per the close decision and [guide](../README.md).`, oracle: 'test' }])
})

const facePath = 'kb/01_spec/_faces/portal/_processes/renew.process.md'
const faceFiles = {
  'kb/01_spec/_faces/portal/portal.face.md': '---\nid: portal\nlifecycle: accepted\n---\n',
  'kb/01_spec/_faces/portal/portal.store.md': '---\nlifecycle: accepted\n---\n\n## Client keys\n\n| Key | Type | Initial | Persist | Notes |\n|---|---|---|---|---|\n| `expiresAt` | timestamp | — | local | |\n',
  'kb/01_spec/_faces/portal/_screens/sign-in.screen.md': '---\nid: portal.sign-in\nmodule: auth\nscreen: sign-in\nlifecycle: accepted\n---\n',
  'kb/01_spec/_design-system/components/session-warning.component.md': '---\nlifecycle: accepted\n---\n',
}

const faceProcess = (id: string, sections: Partial<Record<'Trigger' | 'Runs' | 'Requires' | 'Behaviour', string>>): string => {
  const body = Object.entries(sections).map(([name, text]) => `## ${name}\n\n${text}\n`).join('\n')
  return `---\nid: ${id}\nlifecycle: accepted\n---\n\n# Process\n\n${body}`
}

const deriveFace = async (body: string, path = facePath, id = 'portal.renew') =>
  deriveContract(await plannerProjects.create({ ...descriptors, ...faceFiles, [path]: body }), 'process', id, false, environment)

test('a face process claims its runs after its trigger, and requires its store, the screens it opens and the components it shows', async () => {
  const contract = await deriveFace(faceProcess('portal.renew', {
    Trigger: '1 minute before store `expiresAt`.',
    Runs: '`once per device`',
    Behaviour: '- B1: clear store `expiresAt` in every tab.\n- B2: → [portal.sign-in](../_screens/sign-in.screen.md) with return.\n- B3: show [session-warning](../../../_design-system/components/session-warning.component.md).',
  }))
  expect(contract.refused).toBeUndefined()
  expect(contract.claims?.map((claim) => claim.id)).toEqual(['portal.renew/trigger', 'portal.renew/runs', 'portal.renew/step/B1', 'portal.renew/step/B2', 'portal.renew/step/B3'])
  expect(contract.claims?.[1]?.fingerprint).toBe(fingerprint('once per device'))
  expect(contract.runs).toBe('once per device')
  expect(contract.requires).toEqual([
    { kind: 'component', id: 'session-warning', ordering: true },
    { kind: 'screen', id: 'portal.sign-in', ordering: true },
    { kind: 'store', id: 'portal', ordering: true },
  ])
})

test('a face process with no runs and no store key claims and requires what it did before', async () => {
  const contract = await deriveFace(faceProcess('portal.renew', { Trigger: 'Start-up.', Behaviour: '- B1: warm the cache.' }))
  expect(contract.claims?.map((claim) => claim.id)).toEqual(['portal.renew/trigger', 'portal.renew/step/B1'])
  expect(contract.requires ?? []).toEqual([])
  expect(contract.runs).toBeUndefined()
})

test.each([
  ['a runs value outside the closed list', faceProcess('portal.renew', { Trigger: 'Start-up.', Runs: 'once per window' }), facePath, 'portal.renew'],
  ['runs on a module process', process({ Trigger: 'Start-up.', Behaviour: '- B1: close.' }).replace('## Trigger', '## Runs\n\nonce per tab\n\n## Trigger'), processPath, 'billing.nightly-close'],
])('refuses %s with DR-P3', async (_name, body, path, id) => {
  const contract = await deriveFace(body, path, id)
  expect([...new Set(contract.refused?.map((entry) => entry.class))]).toEqual(['DR-P3'])
})
