import { afterEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { readBindingCandidates } from '@/remap/read-binding-candidates'
import { readRemap } from '@/remap/read-remap'

import { plannerProjects } from './create-planner-project'

interface Fixture {
  name: string
  files: Record<string, string>
}

const fixtureRoot = resolve(import.meta.dir, 'fixtures/derive-contract')
const fixtures = JSON.parse(readFileSync(resolve(fixtureRoot, 'cases.json'), 'utf8')) as Fixture[]
const documents = JSON.parse(readFileSync(resolve(fixtureRoot, 'documents.json'), 'utf8')) as Record<string, string>
const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }
const profile = '.claude/skills/inspire-code-nestjs/SKILL.md'

afterEach(plannerProjects.removeAll)

async function project(change: (files: Record<string, string>) => void = () => undefined): Promise<{ root: string, files: Record<string, string> }> {
  const fixture = fixtures.find((candidate) => candidate.name === 'binding-guarded-action')
  if (fixture === undefined) throw new Error('Missing fixture')
  const files: Record<string, string> = {}
  for (const [path, hash] of Object.entries(fixture.files)) files[path] = documents[hash] ?? ''
  change(files)
  return { root: await plannerProjects.create(files), files }
}

test('a project with no conversion and no renamed screen reads only its bound actions', async () => {
  const { root } = await project()
  const reading = readRemap(root, undefined, undefined, environment)
  expect(reading.screens).toEqual([])
  expect(reading.screenClaims).toBeNull()
  expect(reading.links).toBeNull()
  expect(reading.boundActions.map((action) => action.id)).toEqual(['auth.user.create'])
  expect(Object.keys(reading.boundActions[0]?.fingerprints ?? {})).toContain('auth.user.create/binding/route')
})

test('a claim whose text did not change between two trees is in neither list', async () => {
  const before = await project()
  const after = await project()
  const reading = readRemap(after.root, before.root, after.root, environment)
  expect(reading.links).toEqual({ restamps: {}, changed: {} })
})

test('a claim whose text changed between two trees is reported as changed with its old fingerprint', async () => {
  const action = 'spec/kb/01_spec/_modules/auth/_domain/user/user.create.action.md'
  const before = await project()
  const after = await project((files) => { files[action] = (files[action] ?? '').replace(/^(1\. `B1` — )/m, '$1First, ') })
  const earlier = readRemap(before.root, undefined, undefined, environment)
  const reading = readRemap(after.root, before.root, after.root, environment)
  const changed = Object.keys(reading.links?.changed ?? {})
  expect(changed.length).toBeGreaterThan(0)
  expect(reading.links?.restamps).toEqual({})
  expect(changed.every((id) => id.startsWith('auth.user.create/'))).toBe(true)
  expect(earlier.links).toBeNull()
})

test('each binding claim carries one candidate for each version of the bindings', async () => {
  const { root, files } = await project()
  const current = files[profile] ?? ''
  const candidates = readBindingCandidates(root, [current, current, `${current}\n`], undefined, environment)
  const reading = readRemap(root, undefined, undefined, environment)
  expect(candidates.profile).toBe(profile)
  expect(candidates.versions).toBe(1)
  const route = candidates.claims.find((claim) => claim.claimId === 'auth.user.create/binding/route')
  expect(route?.current).toBe(reading.boundActions[0]?.fingerprints['auth.user.create/binding/route'] ?? '')
  expect(route?.versions).toHaveLength(1)
  expect(route?.versions[0]?.rule).toBe(route?.current ?? '')
})

test('a path list keeps only the bound actions it names', async () => {
  const { root, files } = await project()
  const candidates = readBindingCandidates(root, [files[profile] ?? ''], new Set(['spec/kb/01_spec/_modules/auth/_domain/password/password.hash.action.md']), environment)
  expect(candidates.claims).toEqual([])
})
