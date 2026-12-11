import { afterEach, describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deriveCommand } from '@/contracts/derive-command'
import { deriveContract } from '@/contracts/derive-contract'
import { fingerprintPayload } from '@/contracts/fingerprint-payload'
import type { Unit } from '@/interfaces/unit'
import type { UnitContract } from '@/interfaces/unit-contract'
import { deriveUnits } from '@/planner/derive-units'
import { resolveLayerProfiles } from '@/planner/resolve-layer-profiles'
import { plannerProjects } from './create-planner-project'
import { fixtureCaseFiles } from './fixture-case-files'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const stackPath = 'spec/kb/00_bootstrap/stack.md'
const userPath = 'spec/kb/01_spec/_modules/auth/_domain/user/user.entity.md'
const orgPath = 'spec/kb/01_spec/_modules/auth/_domain/org/org.entity.md'
const clickhouseSkill = '---\nname: ch\ndescription: clickhouse conventions\nstack: clickhouse\nlayer: backend\n---\n\n## Persistence\nMergeTree tables.\n'
const postgresSkill = '---\nname: pg\ndescription: postgres conventions\nstack: postgres\nlayer: backend\n---\n\n## Persistence\nOne table per entity.\n'
const bareSkill = '---\nname: ch\ndescription: clickhouse conventions\nstack: clickhouse\nlayer: backend\n---\n\n## Layering\nNot applicable.\n'
const baseCase = 'binding-guarded-action'
const fixtureRoot = resolve(import.meta.dir, 'fixtures/entity-datastore')

interface Expectation {
  datastore?: string
  claim?: [string, string]
  refused?: RegExp
}

const inspireCases: [string, string, Expectation][] = [
  ['default-applies', 'genomics.sample', { datastore: 'metadata' }],
  ['default-applies', 'genomics.variant', { datastore: 'analytics', claim: ['analytics', 'clickhouse'] }],
  ['default-undeclared', 'genomics.sample', { refused: /default_datastore: `warehouse` is not in stack\.md's datastores:/ }],
  ['default-undeclared', 'genomics.variant', { datastore: 'analytics', claim: ['analytics', 'clickhouse'] }],
  ['default-without-datastores', 'genomics.variant', { refused: /sets default_datastore: `metadata` and declares no datastores:/ }],
  ['missing-without-default', 'genomics.variant', { refused: /declares 2 datastores and no default_datastore:/ }],
  ['named-undeclared', 'genomics.variant', { refused: /datastore: `warehouse` is not in stack\.md's datastores:/ }],
  ['no-datastores-field-undeclared', 'genomics.variant', { refused: /datastore: `analytics`, and stack\.md declares no datastores:/ }],
  ['no-datastores-silent', 'genomics.variant', {}],
  ['reference-crosses-warns', 'genomics.finding', { datastore: 'metadata' }],
  ['reference-crosses-warns', 'genomics.variant', { datastore: 'analytics', claim: ['analytics', 'clickhouse'] }],
  ['reference-same-datastore-silent', 'genomics.finding', { datastore: 'metadata' }],
  ['reference-same-datastore-silent', 'genomics.sample', { datastore: 'metadata' }],
  ['scope-limits-entities', 'genomics.variant', { datastore: 'analytics', claim: ['analytics', 'clickhouse'] }],
  ['scope-limits-entities', 'metadata.sample', { refused: /declares 2 datastores and no default_datastore:/ }],
  ['single-entry-is-default', 'genomics.sample', { datastore: 'metadata' }],
  ['unserved-no-persistence', 'genomics.variant', { refused: /no stack skill with stack: clickhouse has a ## Persistence section/ }],
  ['unserved-not-in-profiles', 'genomics.variant', { refused: /maps to stack id `clickhouse`, which stack\.md's profiles: does not list/ }],
]

const baseContracts = JSON.parse(readFileSync(resolve(import.meta.dir, 'fixtures/derive-contract/cases.json'), 'utf8')) as { name: string, contract?: UnitContract }[]

describe('INSPIRE entity-datastore fixtures', () => {
  test.each(inspireCases)('%s derives %s', (name, id, expected) => {
    expectDerivation(deriveContract(resolve(fixtureRoot, name), 'entity', id, false, environment), expected)
  })
})

describe('the D2 resolution table', () => {
  test.each<[string, string, string, Expectation]>([
    ['no datastores, no field: the implied datastore', 'profiles: [react, nestjs]', '', {}],
    ['no datastores, a field: refused', 'profiles: [react, nestjs]', 'datastore: analytics', { refused: /datastore: `analytics`, and stack\.md declares no datastores:/ }],
    ['one entry, no field: that entry', 'profiles: [react, nestjs, postgres]\ndatastores:\n  metadata: postgres', '', { datastore: 'metadata' }],
    ['one entry, naming it: that entry', 'profiles: [react, nestjs, postgres]\ndatastores:\n  metadata: postgres', 'datastore: metadata', { datastore: 'metadata' }],
    ['one entry, naming another: refused', 'profiles: [react, nestjs, postgres]\ndatastores:\n  metadata: postgres', 'datastore: analytics', { refused: /datastore: `analytics` is not in stack\.md's datastores:/ }],
    ['two with a default, no field: the default', twoDatastores('default_datastore: metadata'), '', { datastore: 'metadata' }],
    ['two with a default, naming the other: that entry', twoDatastores('default_datastore: metadata'), 'datastore: analytics', { datastore: 'analytics', claim: ['analytics', 'clickhouse'] }],
    ['two with a default, naming an undeclared one: refused', twoDatastores('default_datastore: metadata'), 'datastore: warehouse', { refused: /datastore: `warehouse` is not in stack\.md's datastores:/ }],
    ['two without a default, no field: refused', twoDatastores(''), '', { refused: /declares 2 datastores and no default_datastore:, so the entity must name one/ }],
    ['two without a default, naming one: that entry', twoDatastores(''), 'datastore: metadata', { datastore: 'metadata', claim: ['metadata', 'postgres'] }],
  ])('%s', async (_name, stack, field, expected) => {
    const root = await datastoreProject(stack, field)
    expectDerivation(deriveContract(root, 'entity', 'auth.user', false, environment), expected)
  })
})

describe('DR-D3', () => {
  test.each<[string, string, string, Record<string, string>, RegExp]>([
    ['the default is not declared', twoDatastores('default_datastore: warehouse'), '', {}, /the entity names no datastore, and default_datastore: `warehouse` is not in stack\.md's datastores:/],
    ['a default without datastores', 'profiles: [react, nestjs]\ndefault_datastore: metadata', '', {}, /stack\.md sets default_datastore: `metadata` and declares no datastores:/],
    ['the stack id is not in profiles', 'profiles: [react, nestjs, postgres]\ndatastores:\n  metadata: postgres\n  analytics: clickhouse\ndefault_datastore: metadata', 'datastore: analytics', {}, /maps to stack id `clickhouse`, which stack\.md's profiles: does not list/],
    ['no skill of that stack has ## Persistence', twoDatastores('default_datastore: metadata'), 'datastore: analytics', { '.claude/skills/ch/SKILL.md': bareSkill }, /no stack skill with stack: clickhouse has a ## Persistence section/],
    ['no skill of that stack at all', twoDatastores('default_datastore: metadata'), 'datastore: analytics', { '.claude/skills/ch/SKILL.md': '' }, /no stack skill with stack: clickhouse has a ## Persistence section/],
  ])('refuses when %s', async (_name, stack, field, skills, message) => {
    const root = await datastoreProject(stack, field, skills)
    const contract = deriveContract(root, 'entity', 'auth.user', false, environment)
    expect(contract.refused?.map((refusal) => refusal.class)).toEqual(['DR-D3'])
    expect(contract.refused?.[0]?.message).toMatch(message)
    expect(contract.refused?.[0]?.remedy).toBe("/inspire-domain update auth.user for the entity's datastore: field; /inspire-bootstrap for stack.md's datastores:")
    expect(contract.refused?.[0]?.target).toBe(userPath)
  })
})

describe('claims and fingerprints', () => {
  test('a KB without datastores derives the contracts it derived before', async () => {
    const root = await plannerProjects.create(fixtureCaseFiles(baseCase))
    const action = baseContracts.find(({ name }) => name === baseCase)?.contract
    expect(deriveContract(root, 'action', 'auth.user.create', false, environment)).toEqual(action ?? { schema: 'inspire.derived-contract/1', unit: { kind: 'action', id: '', path: '', lifecycle: '' } })
    expect(deriveContract(root, 'entity', 'auth.user', false, environment).unit).not.toHaveProperty('datastore')
  })

  test('declaring datastores keeps every claim of an entity in the default', async () => {
    const before = deriveContract(await plannerProjects.create(fixtureCaseFiles(baseCase)), 'entity', 'auth.user', false, environment)
    for (const field of ['', 'datastore: metadata']) {
      const after = deriveContract(await datastoreProject(twoDatastores('default_datastore: metadata'), field), 'entity', 'auth.user', false, environment)
      expect(after.claims).toEqual(before.claims ?? [])
      expect(after.unit.datastore).toBe('metadata')
    }
  })

  test('moving out of the default adds the claim, between two others makes it stale, and back removes it', async () => {
    const stack = 'profiles: [react, nestjs, postgres, clickhouse]\ndatastores:\n  metadata: postgres\n  analytics: clickhouse\n  archive: clickhouse\ndefault_datastore: metadata'
    const claimsIn = async (field: string) => deriveContract(await datastoreProject(stack, field), 'entity', 'auth.user', false, environment).claims ?? []
    const inDefault = await claimsIn('')
    const inAnalytics = await claimsIn('datastore: analytics')
    const inArchive = await claimsIn('datastore: archive')
    expect(inAnalytics.slice(0, -1)).toEqual(inDefault)
    expect(inAnalytics.at(-1)).toEqual({ id: 'auth.user/datastore', oracle: 'store', fingerprint: fingerprintPayload(['datastore', 'analytics', 'clickhouse']) })
    expect(inArchive.at(-1)?.id).toBe('auth.user/datastore')
    expect(inArchive.at(-1)?.fingerprint).not.toBe(inAnalytics.at(-1)?.fingerprint)
    expect(await claimsIn('datastore: metadata')).toEqual(inDefault)
  })

  test('changing default_datastore alone moves no claim', async () => {
    const claimsWith = async (defaultDatastore: string) =>
      deriveContract(await datastoreProject(twoDatastores(`default_datastore: ${defaultDatastore}`), ''), 'entity', 'auth.user', false, environment)
    const metadata = await claimsWith('metadata')
    const analytics = await claimsWith('analytics')
    expect(analytics.unit.datastore).toBe('analytics')
    expect(analytics.claims).toEqual(metadata.claims ?? [])
  })

  test("an action carries each touched entity's datastore and keeps its claims", async () => {
    const before = deriveContract(await plannerProjects.create(fixtureCaseFiles(baseCase)), 'action', 'auth.user.create', false, environment)
    const after = deriveContract(await datastoreProject(twoDatastores('default_datastore: metadata'), 'datastore: analytics'), 'action', 'auth.user.create', false, environment)
    const entities = after.entities as { id: string, datastore?: string }[]
    expect(entities.map(({ id, datastore }) => [id, datastore])).toEqual([['auth.user', 'analytics']])
    expect(Object.keys(entities[0] ?? {})).toEqual(['id', 'as_input', 'effect', 'fields', 'datastore'])
    expect(after.claims).toEqual(before.claims ?? [])
  })
})

describe('the plan and the unit task', () => {
  test('gives an entity its datastore and only its own database skill', async () => {
    const stack = 'profiles: [react, nestjs, postgres, clickhouse]\ndatastores:\n  metadata: postgres\n  analytics: clickhouse\ndefault_datastore: metadata'
    const root = await datastoreProject(stack, 'datastore: analytics')
    const derived = await deriveUnits(deriveCommand, [
      { kind: 'entity', path: userPath },
      { kind: 'entity', path: orgPath },
      { kind: 'action', path: 'spec/kb/01_spec/_modules/auth/_domain/user/user.create.action.md' },
    ], root, { PATH: process.env.PATH, ...environment })
    const units = derived.map(({ unit }) => [unit.id, unit.datastore, unit.profiles])
    expect(units).toEqual([
      ['auth.user', 'analytics', ['clickhouse', 'nestjs', 'typescript']],
      ['auth.org', 'metadata', ['nestjs', 'typescript', 'postgres']],
      ['auth.user.create', null, ['clickhouse', 'nestjs', 'typescript', 'postgres']],
    ])
  })

  test('never filters the backend framework when it serves the default datastore', async () => {
    const stack = 'profiles: [react, nestjs, clickhouse]\ndatastores:\n  metadata: nestjs\n  analytics: clickhouse\ndefault_datastore: metadata'
    const root = await datastoreProject(stack, '')
    const env = { PATH: process.env.PATH, ...environment }
    const [user] = await deriveUnits(deriveCommand, [{ kind: 'entity', path: userPath }], root, env)
    expect(user?.unit.profiles).toEqual(['nestjs', 'typescript'])
    await Bun.write(resolve(root, userPath), (fixtureCaseFiles(baseCase)[userPath] ?? '').replace('lifecycle: accepted\n', 'lifecycle: accepted\ndatastore: analytics\n'))
    const [moved] = await deriveUnits(deriveCommand, [{ kind: 'entity', path: userPath }], root, env)
    expect(moved?.unit.profiles).toEqual(['clickhouse', 'nestjs', 'typescript'])
  })

  test('serves a database skill at layer: backend to backend units only', async () => {
    const root = await datastoreProject('profiles: [react, nestjs, postgres, clickhouse]\ndatastores:\n  metadata: postgres\n  analytics: clickhouse\ndefault_datastore: metadata', '')
    const profiles = resolveLayerProfiles(root, environment)
    expect(profiles.frontend).toEqual(['react', 'typescript'])
    expect(profiles.backend).toEqual(['clickhouse', 'nestjs', 'typescript', 'postgres'])
    expect(profiles.databaseStacks).toEqual(new Map([['metadata', 'postgres'], ['analytics', 'clickhouse']]))
  })

  test('keeps one binding profile when two database skills are at layer: backend', async () => {
    const root = await datastoreProject(twoDatastores('default_datastore: metadata'), 'datastore: analytics')
    const contract = deriveContract(root, 'action', 'auth.user.create', false, environment)
    expect(contract.refused).toBeUndefined()
    expect(contract.claims?.filter(({ id }) => id.includes('/binding/')).map(({ id }) => id)).toEqual([
      'auth.user.create/binding/route', 'auth.user.create/binding/dispatch', 'auth.user.create/binding/guard',
    ])
  })
})

describe('references across datastores', () => {
  test('keep their store oracle and fingerprint', () => {
    const contract = deriveContract(resolve(fixtureRoot, 'reference-crosses-warns'), 'entity', 'genomics.finding', false, environment)
    expect(contract.claims?.find(({ id }) => id === 'genomics.finding/field/parent_id/references')).toEqual({
      id: 'genomics.finding/field/parent_id/references', oracle: 'store', fingerprint: fingerprintPayload(['references(genomics.variant)']),
    })
  })
})

async function fixtureProject(name: string): Promise<string> {
  const root = resolve(fixtureRoot, name)
  const files: Record<string, string> = {}
  for (const path of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (path.endsWith('.md')) files[path] = readFileSync(resolve(root, path), 'utf8')
  }
  return plannerProjects.create(files)
}

function expectDerivation(contract: UnitContract, expected: Expectation): void {
  if (expected.refused !== undefined) {
    expect(contract.refused?.map((refusal) => refusal.class)).toEqual(['DR-D3'])
    expect(contract.refused?.[0]?.message).toMatch(expected.refused)
    return
  }
  expect(contract.refused).toBeUndefined()
  expect(contract.unit.datastore ?? null).toBe(expected.datastore ?? null)
  const claim = contract.claims?.find(({ id }) => id.endsWith('/datastore'))
  if (expected.claim === undefined) {
    expect(claim).toBeUndefined()
    return
  }
  expect(contract.claims?.at(-1)).toEqual({ id: `${contract.unit.id}/datastore`, oracle: 'store', fingerprint: fingerprintPayload(['datastore', ...expected.claim]) })
}

function twoDatastores(defaultLine: string): string {
  return `profiles: [react, nestjs, postgres, clickhouse]\ndatastores:\n  metadata: postgres\n  analytics: clickhouse\n${defaultLine}`
}

async function datastoreProject(stack: string, field: string, extra: Record<string, string> = {}): Promise<string> {
  const files = fixtureCaseFiles(baseCase)
  const user = files[userPath] ?? ''
  return plannerProjects.create({
    ...files,
    [stackPath]: `---\n${stack}\n---\n\n# Stack\n`,
    [userPath]: field === '' ? user : user.replace('lifecycle: accepted\n', `lifecycle: accepted\n${field}\n`),
    '.claude/skills/ch/SKILL.md': clickhouseSkill,
    '.claude/skills/pg/SKILL.md': postgresSkill,
    ...extra,
  })
}

function unit(kind: Unit['kind'], id: string, population: Unit['population']): Unit {
  return { kind, id, path: `spec/${id}.md`, module: 'genomics', face: null, population, datastore: null, profiles: [], requires: [], claims: 1 }
}
