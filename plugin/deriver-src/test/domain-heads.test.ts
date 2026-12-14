import { afterEach, expect, test } from 'bun:test'
import { deriveContract } from '@/contracts/derive-contract'
import { plannerProjects } from './create-planner-project'
import { inspireLock } from './inspire-lock'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'kb', SDD_SPEC_ROOT: 'kb/01_spec' }
const domain = 'kb/01_spec/_modules/lab/_domain'
const samplePath = `${domain}/sample/sample.entity.md`
const auditPath = `${domain}/audit/audit.entity.md`
const createPath = `${domain}/sample/sample.create.action.md`

const entity = (id: string, fields: Record<string, string>, frontmatter = ''): string => [
  `---\nid: ${id}\nlifecycle: accepted\n${frontmatter}---`,
  '',
  '## Purpose',
  `The ${id}.`,
  '',
  '## Rationale',
  'Samples are tracked one by one.',
  '',
  '## Invariants',
  'None beyond Fields constraints.',
  '',
  '## Fields',
  '',
  '| Field | Type | Notes |',
  '|---|---|---|',
  ...Object.keys(fields).map((name) => `| \`${name}\` | string | The ${name}. |`),
  '',
  ...Object.entries(fields).flatMap(([name, constraints]) => [`### ${name}`, `Constraints: \`${constraints}\``, '']),
  '## Touched by',
  '',
  '| Action | Touch | Notes |',
  '|---|---|---|',
  '',
].join('\n')

const action = (postcondition: string, error = ''): string => [
  '---\nid: lab.sample.create\nlifecycle: accepted\n---',
  '',
  '## Purpose',
  'Register a sample.',
  '',
  '## Inputs',
  '',
  '| Parameter | Type | Required | Description |',
  '|---|---|---|---|',
  '| `code` | string | yes | The code. |',
  '| `kind` | string | yes | The kind. |',
  '',
  '### code',
  'Constraints: `len(3, 12)`',
  '',
  '### kind',
  'Constraints: `enum(blood|urine)`',
  '',
  '## Outputs',
  '',
  '| Field | Type | Description |',
  '|---|---|---|',
  '| `id` | uuid | The new id. |',
  '',
  '## Entities',
  '',
  '### [lab.sample](sample.entity.md)',
  '**As input:** shape · **Effect:** create',
  '',
  '| Field | Touch | Type | Mapping | Notes |',
  '|---|---|---|---|---|',
  '| `id` | written | uuid | `uuid()` | |',
  '| `code` | written | string | `input.code` | |',
  '',
  '## Preconditions',
  'None.',
  '',
  '## Behavior',
  '1. `B1` — Persist the sample.',
  '',
  '## Postconditions',
  '- `Q1` — returns(id) — The caller receives the id.',
  postcondition,
  '',
  '## Errors',
  '- `code_taken` — unique(code) — The code is taken.',
  error,
  '',
].join('\n')

const sample = entity('lab.sample', { id: 'nonnull, unique, immutable', code: 'nonnull, unique, len(3, 12), pattern(/^[A-Z0-9-]+$/)', kind: 'enum(blood|urine)', volume: 'min(0), max(50)' })
const audit = (frontmatter = ''): string => entity('lab.audit', { id: 'nonnull, unique, immutable', note: 'len(0, 200)' }, frontmatter)

async function derive(kind: 'entity' | 'action', id: string, files: Record<string, string>) {
  return deriveContract(await plannerProjects.create({ ...inspireLock(), ...files }), kind, id, false, environment)
}

test('enum, min, max, len and pattern are store claims on an entity field', async () => {
  const contract = await derive('entity', 'lab.sample', { [samplePath]: sample })
  expect(contract.refused).toBeUndefined()
  const oracles = Object.fromEntries((contract.claims ?? []).map((claim) => [claim.id, claim.oracle]))
  for (const id of ['code/len', 'code/pattern', 'kind/enum', 'volume/min', 'volume/max', 'code/unique']) expect(oracles[`lab.sample/field/${id}`]).toBe('store')
  const fields = contract.fields as { constraints: { oracle: string }[] }[]
  expect(fields.flatMap((field) => field.constraints.map((constraint) => constraint.oracle))).not.toContain('test')
})

test('the same words are test claims on an action input, and store on the fields it touches', async () => {
  const contract = await derive('action', 'lab.sample.create', { [samplePath]: sample, [createPath]: action('') })
  expect(contract.refused).toBeUndefined()
  const oracles = Object.fromEntries((contract.claims ?? []).map((claim) => [claim.id, claim.oracle]))
  expect(oracles['lab.sample.create/input/code/len']).toBe('test')
  expect(oracles['lab.sample.create/input/kind/enum']).toBe('test')
  const entities = contract.entities as { fields: { field: string, constraints: { word: string, oracle: string }[] }[] }[]
  const code = entities[0]?.fields.find((field) => field.field === 'code')
  expect(code?.constraints.find((constraint) => constraint.word === 'len')?.oracle).toBe('store')
})

test('unchanged on an entity outside ## Entities orders the action after that entity', async () => {
  const contract = await derive('action', 'lab.sample.create', { [samplePath]: sample, [auditPath]: audit(), [createPath]: action('- `Q2` — unchanged(lab.audit) — No audit row is written.') })
  expect(contract.refused).toBeUndefined()
  expect(contract.requires).toEqual([
    { kind: 'entity', id: 'lab.audit', ordering: true },
    { kind: 'entity', id: 'lab.sample', ordering: true },
  ])
})

test.each(['exists(lab.audit)', 'references(lab.audit)'])('an error head %s outside ## Entities orders the action after that entity', async (head) => {
  const contract = await derive('action', 'lab.sample.create', { [samplePath]: sample, [auditPath]: audit(), [createPath]: action('', `- \`no_audit\` — ${head} — The audit trail is missing.`) })
  expect(contract.requires).toContainEqual({ kind: 'entity', id: 'lab.audit', ordering: true })
})

test('an error head naming no entity document adds no edge', async () => {
  const contract = await derive('action', 'lab.sample.create', { [samplePath]: sample, [createPath]: action('', '- `no_audit` — exists(lab.audit) — The audit trail is missing.') })
  expect(contract.requires).toEqual([{ kind: 'entity', id: 'lab.sample', ordering: true }])
})

test('unchanged on an entity that requires the action keeps the edge without ordering, so no cycle', async () => {
  const requires = 'requires:\n  - "[lab.sample.create](../sample/sample.create.action.md)"\n'
  const files = { [samplePath]: sample, [auditPath]: audit(requires), [createPath]: action('- `Q2` — unchanged(lab.audit) — No audit row is written.') }
  const contract = await derive('action', 'lab.sample.create', files)
  expect(contract.refused).toBeUndefined()
  expect(contract.requires).toContainEqual({ kind: 'entity', id: 'lab.audit', ordering: false })
  const auditContract = await derive('entity', 'lab.audit', files)
  expect(auditContract.requires).toContainEqual({ kind: 'action', id: 'lab.sample.create', ordering: true })
})
