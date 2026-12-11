import { afterEach, describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { deriveCommand } from '@/contracts/derive-command'
import { deriveContract } from '@/contracts/derive-contract'
import { fingerprintPayload } from '@/contracts/fingerprint-payload'
import type { Unit } from '@/interfaces/unit'
import { deriveUnits } from '@/planner/derive-units'
import { plannerProjects } from './create-planner-project'
import { fixtureCaseFiles } from './fixture-case-files'
import { inspireLock } from './inspire-lock'

afterEach(plannerProjects.removeAll)

const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const fixtureRoot = resolve(import.meta.dir, 'fixtures/entity-datastore')
const callPath = 'spec/kb/01_spec/_modules/findings/_domain/finding_call/finding_call.entity.md'
const userPath = 'spec/kb/01_spec/_modules/auth/_domain/user/user.entity.md'
const baseCase = 'binding-guarded-action'

describe('INSPIRE embedded fixtures', () => {
  test('an embedded entity lives in its parent datastore and claims its embedding instead of a table', () => {
    const root = resolve(fixtureRoot, 'embedded-in-parent-datastore-silent')
    for (const id of ['findings.finding_call', 'findings.finding_note']) {
      const contract = deriveContract(root, 'entity', id, false, environment)
      expect(contract.refused).toBeUndefined()
      expect(contract.unit.embedded_in).toBe('findings.molecular_finding')
      expect(contract.unit.datastore).toBe('analytics')
      expect(contract.requires).toContainEqual({ kind: 'entity', id: 'findings.molecular_finding', ordering: true })
      expect(contract.claims?.at(-1)).toEqual({
        id: `${id}/embedded`, oracle: 'store', fingerprint: fingerprintPayload(['embedded', 'findings.molecular_finding', 'clickhouse']),
      })
      expect(contract.claims?.some(({ id: claim }) => claim.endsWith('/datastore'))).toBe(false)
    }
  })

  test('the parent derives as it would without the entities it holds', () => {
    const contract = deriveContract(resolve(fixtureRoot, 'embedded-in-parent-datastore-silent'), 'entity', 'findings.molecular_finding', false, environment)
    expect(contract.refused).toBeUndefined()
    expect(contract.unit).not.toHaveProperty('embedded_in')
    expect(contract.claims?.at(-1)?.id).toBe('findings.molecular_finding/datastore')
  })

  test.each<[string, RegExp[]]>([
    ['findings.orphan_call', [/embedded_in: `findings\.nothing` names no other entity document/]],
    ['findings.self_call', [/embedded_in: `findings\.self_call` names no other entity document/]],
    ['findings.call_detail', [/embedded_in: `findings\.finding_call` names an entity that is itself embedded/]],
    ['findings.finding_call', [
      /datastore: `analytics`, and the rows live in `findings\.molecular_finding`'s row, in datastore `none`/,
      /`sample` carries `unique`/,
      /`taken_at` carries `immutable`/,
    ]],
  ])('DR-D4 refuses %s', (id, messages) => {
    const contract = deriveContract(resolve(fixtureRoot, 'embedded-placement-errors'), 'entity', id, false, environment)
    expect(contract.refused?.map((refusal) => refusal.class)).toEqual(messages.map(() => 'DR-D4'))
    for (const message of messages) {
      expect(contract.refused?.some((refusal) => message.test(refusal.message))).toBe(true)
    }
    expect(contract.refused?.[0]?.remedy).toBe(`/inspire-domain update ${id} for the entity's embedded_in:, datastore: or field constraints`)
  })

  test('a missing parent is not required', () => {
    const contract = deriveContract(resolve(fixtureRoot, 'embedded-placement-errors'), 'entity', 'findings.orphan_call', false, environment)
    expect(contract.requires ?? []).not.toContainEqual(expect.objectContaining({ id: 'findings.nothing' }))
  })

  test('references into and out of an embedded entity derive without a refusal', () => {
    const root = resolve(fixtureRoot, 'embedded-reference-warns')
    for (const id of ['findings.finding_call', 'findings.review']) {
      expect(deriveContract(root, 'entity', id, false, environment).refused).toBeUndefined()
    }
  })
})

describe('claims and fingerprints', () => {
  test('embedding an entity keeps its field and invariant claims and trades its datastore claim for the embedded one', async () => {
    const files = await fixtureFiles('embedded-in-parent-datastore-silent')
    const embedded = files[callPath] ?? ''
    const standalone = embedded.replace('embedded_in: findings.molecular_finding\n', 'datastore: analytics\n')
    const before = deriveContract(await plannerProjects.create({ ...files, [callPath]: standalone }), 'entity', 'findings.finding_call', false, environment)
    const after = deriveContract(await plannerProjects.create(files), 'entity', 'findings.finding_call', false, environment)
    expect(before.claims?.at(-1)?.id).toBe('findings.finding_call/datastore')
    expect(after.claims?.slice(0, -1)).toEqual(before.claims?.slice(0, -1) ?? [])
    expect(after.claims?.at(-1)?.id).toBe('findings.finding_call/embedded')
  })

  test('moving to another parent makes the embedded claim stale', async () => {
    const files = await fixtureFiles('embedded-in-parent-datastore-silent')
    const otherPath = 'spec/kb/01_spec/_modules/findings/_domain/other_finding/other_finding.entity.md'
    const parent = files['spec/kb/01_spec/_modules/findings/_domain/molecular_finding/molecular_finding.entity.md'] ?? ''
    const moved = {
      ...files,
      [otherPath]: parent.replaceAll('molecular_finding', 'other_finding'),
      [callPath]: (files[callPath] ?? '').replace('embedded_in: findings.molecular_finding', 'embedded_in: findings.other_finding'),
    }
    const before = deriveContract(await plannerProjects.create(files), 'entity', 'findings.finding_call', false, environment)
    const after = deriveContract(await plannerProjects.create(moved), 'entity', 'findings.finding_call', false, environment)
    expect(after.claims?.at(-1)?.id).toBe('findings.finding_call/embedded')
    expect(after.claims?.at(-1)?.fingerprint).not.toBe(before.claims?.at(-1)?.fingerprint)
  })

  test('without datastores an embedded entity carries no datastore, and DR-D4 refuses its immutable fields', async () => {
    const files = fixtureCaseFiles(baseCase)
    const user = (files[userPath] ?? '').replace('lifecycle: accepted\n', 'lifecycle: accepted\nembedded_in: auth.org\n')
    const contract = deriveContract(await plannerProjects.create({ ...files, [userPath]: user }), 'entity', 'auth.user', false, environment)
    expect(contract.unit).not.toHaveProperty('datastore')
    expect(contract.refused?.map(({ message }) => message.replace(/^DR-D4: /, '')).sort()).toEqual([
      '`created_at` carries `immutable`, which no store enforces on one element of an array; state the rule as an invariant',
      '`org_id` carries `immutable`, which no store enforces on one element of an array; state the rule as an invariant',
    ])
  })

  test("an action carries each touched entity's parent and keeps its claims", async () => {
    const files = fixtureCaseFiles(baseCase)
    const before = deriveContract(await plannerProjects.create(files), 'action', 'auth.user.create', false, environment)
    const user = (files[userPath] ?? '').replace('lifecycle: accepted\n', 'lifecycle: accepted\nembedded_in: auth.org\n')
    const after = deriveContract(await plannerProjects.create({ ...files, [userPath]: user }), 'action', 'auth.user.create', false, environment)
    const entities = after.entities as Record<string, unknown>[]
    expect(entities.map(({ id, embedded_in }) => [id, embedded_in])).toEqual([['auth.user', 'auth.org']])
    expect(Object.keys(entities[0] ?? {})).toEqual(['id', 'as_input', 'effect', 'fields', 'embedded_in'])
    expect(after.claims).toEqual(before.claims ?? [])
  })
})

describe('the plan and the unit task', () => {
  test("gives an embedded entity its parent's datastore skill", async () => {
    const root = await plannerProjects.create(await fixtureFiles('embedded-in-parent-datastore-silent'))
    const [call] = await deriveUnits(deriveCommand, [{ kind: 'entity', path: callPath }], root, { PATH: process.env.PATH, ...environment })
    expect(call?.unit.datastore).toBe('analytics')
    expect(call?.unit.profiles).toContain('clickhouse')
    expect(call?.unit.requires).toContainEqual(expect.objectContaining({ id: 'findings.molecular_finding' }))
  })
})

describe('a built entity that becomes embedded', () => {
  const kbUser = 'inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md'

  async function builtProject(embed: boolean, built = true): Promise<string> {
    const files = Object.fromEntries(Object.entries(fixtureCaseFiles(baseCase)).map(([path, body]) => [path.replace('spec/kb/', 'inspire_kb/'), body]))
    const standalone = (files[kbUser] ?? '')
      .replace('nonnull, immutable, references(auth.org)', 'nonnull, references(auth.org)')
      .replace('nonnull, immutable, default(now)', 'nonnull, default(now)')
    const root = await plannerProjects.create({ ...files, ...inspireLock(), [kbUser]: standalone })
    const units: [Unit['kind'], string][] = [['entity', 'auth.user'], ['entity', 'auth.org'], ['action', 'auth.user.create']]
    const citations = units.filter(([, id]) => built || id !== 'auth.user').flatMap(([kind, id]) =>
      (deriveContract(root, kind, id, false, {}).claims ?? []).map((claim) => `// @claim ${claim.id} ${claim.fingerprint}`))
    await Bun.write(resolve(root, 'test/citations.test.ts'), `${citations.join('\n')}\n`)
    if (embed) await Bun.write(resolve(root, kbUser), standalone.replace('lifecycle: accepted\n', 'lifecycle: accepted\nembedded_in: auth.org\n'))
    return root
  }
})

async function fixtureFiles(name: string): Promise<Record<string, string>> {
  const root = resolve(fixtureRoot, name)
  const files: Record<string, string> = {}
  for (const path of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (path.endsWith('.md')) files[path] = readFileSync(resolve(root, path), 'utf8')
  }
  return Promise.resolve(files)
}

function unit(kind: Unit['kind'], id: string, population: Unit['population']): Unit {
  return { kind, id, path: `spec/${id}.md`, module: 'findings', face: null, population, datastore: null, profiles: [], requires: [], claims: 1 }
}
