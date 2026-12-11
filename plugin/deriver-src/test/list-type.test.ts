import { afterEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { deriveContract } from '@/contracts/derive-contract'
import type { UnitContract } from '@/interfaces/unit-contract'

import { plannerProjects } from './create-planner-project'

const fixtureRoot = resolve(import.meta.dir, 'fixtures/derive-contract')
const cases = JSON.parse(readFileSync(resolve(fixtureRoot, 'cases.json'), 'utf8')) as { name: string, files: Record<string, string> }[]
const documents = JSON.parse(readFileSync(resolve(fixtureRoot, 'documents.json'), 'utf8')) as Record<string, string>
const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const actionPath = 'spec/kb/01_spec/_modules/auth/_domain/user/user.create.action.md'
const semanticTypesPath = 'spec/kb/00_bootstrap/semantic-types.md'
const cleanOutputs = '| `id`  | uuid | The newly created user id. |'

afterEach(plannerProjects.removeAll)

async function derive(outputRows: string[], semanticRows: string[] = []): Promise<UnitContract> {
  const clean = cases.find((fixture) => fixture.name === 'clean-action')
  if (clean === undefined) throw new Error('Missing fixture clean-action')
  const files = Object.fromEntries(Object.entries(clean.files).map(([path, hash]) => [path, documents[hash] ?? '']))
  files[actionPath] = (files[actionPath] ?? '').replace(cleanOutputs, [cleanOutputs, ...outputRows].join('\n'))
  files[semanticTypesPath] = `${[(files[semanticTypesPath] ?? '').trimEnd(), ...semanticRows].join('\n')}\n`
  const root = await plannerProjects.create(files)
  return deriveContract(root, 'action', 'auth.user.create', false, environment)
}

function outputTypes(contract: UnitContract): Record<string, unknown> {
  const outputs = (contract as unknown as { outputs?: { fields?: { name: string, type: unknown }[] } }).outputs
  return Object.fromEntries((outputs?.fields ?? []).map((field) => [field.name, field.type]))
}

test('a list of a universal type, a list of records and a record derive with base list and record', async () => {
  const contract = await derive([
    '| `tags` | list<string> | Labels. |',
    '| `items` | `list<record>` | One row per item. |',
    '| `items[].quantity` | integer | How many. |',
    '| `owner` | record | Who placed it. |',
    '| `owner.id` | uuid | The owner. |',
  ])
  expect(contract.refused ?? []).toEqual([])
  expect(outputTypes(contract)).toMatchObject({
    'tags': { name: 'list<string>', base: 'list' },
    'items': { name: 'list<record>', base: 'list' },
    'items[].quantity': { name: 'integer', base: 'integer' },
    'owner': { name: 'record', base: 'record' },
  })
})

test('a list of a project type resolves the element through semantic-types.md', async () => {
  const contract = await derive(['| `states` | list<status> | Each state. |'])
  expect(contract.refused ?? []).toEqual([])
  expect(outputTypes(contract)['states']).toEqual({ name: 'list<status>', base: 'list' })
})

test('a list whose element is unknown, missing or a list is refused', async () => {
  const contract = await derive([
    '| `a` | list<address> | Unknown element. |',
    '| `b` | list<> | No element. |',
    '| `c` | list<list<uuid>> | A list of lists. |',
  ])
  const messages = (contract.refused ?? []).map((refusal) => `${refusal.class} ${refusal.message}`)
  expect(messages).toContain("DR-T1 DR-T1: output `a`'s list element names semantic type `address`, which is in neither the universal vocabulary nor 00_bootstrap/semantic-types.md")
  expect(messages).toContain('DR-T1 DR-T1: output `b` names `list<>`, a list whose element type is missing or is itself a list')
  expect(messages).toContain('DR-T1 DR-T1: output `c` names `list<list<uuid>>`, a list whose element type is missing or is itself a list')
})

test('a project type named list keeps resolving through semantic-types.md', async () => {
  const contract = await derive(['| `rows` | list | Declared by the project. |'], ['| `list` | `json` | An array the project declared. | — |'])
  expect(contract.refused ?? []).toEqual([])
  expect(outputTypes(contract)['rows']).toEqual({ name: 'list', base: 'json' })
})

test('a bare list the project does not declare is refused as unknown', async () => {
  const contract = await derive(['| `rows` | list | Not declared. |'])
  expect((contract.refused ?? []).map((refusal) => refusal.class)).toEqual(['DR-T1'])
})

test('a project type may take a list as its base', async () => {
  const contract = await derive(['| `labels` | tags | Declared on a list. |'], ['| `tags` | `list<string>` | Labels. | — |'])
  expect(contract.refused ?? []).toEqual([])
  expect(outputTypes(contract)['labels']).toEqual({ name: 'tags', base: 'list' })
})

test('a bare list is not a universal base', async () => {
  const contract = await derive(['| `rows` | rows | Declared on a bare list. |'], ['| `rows` | `list` | Rows. | — |'])
  expect((contract.refused ?? []).map((refusal) => refusal.message)).toEqual(['DR-T3: project semantic type `rows` declares no universal base type'])
})

test('a project type named record keeps resolving through semantic-types.md', async () => {
  const contract = await derive(['| `extra` | record | Declared by the project. |', '| `extras` | list<record> | A list of them. |'], ['| `record` | `json` | A record the project declared. | — |'])
  expect(contract.refused ?? []).toEqual([])
  expect(outputTypes(contract)).toMatchObject({
    extra: { name: 'record', base: 'json' },
    extras: { name: 'list<record>', base: 'list' },
  })
})
