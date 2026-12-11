import { afterEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { deriveContract } from '@/contracts/derive-contract'
import type { UnitContract } from '@/interfaces/unit-contract'

import { plannerProjects } from './create-planner-project'

interface Fixture {
  name: string
  files: Record<string, string>
  expect: { exit: number, args: string[], forbidden?: string[], stdout_jq?: { expr: string, equals: string }[] }
  contract?: UnitContract
}

const fixtureRoot = resolve(import.meta.dir, 'fixtures/derive-contract')
const fixtures = JSON.parse(readFileSync(resolve(fixtureRoot, 'cases.json'), 'utf8')) as Fixture[]
const documents = JSON.parse(readFileSync(resolve(fixtureRoot, 'documents.json'), 'utf8')) as Record<string, string>
const cli = resolve(import.meta.dir, '../src/derive.ts')
const environment = { ...process.env, SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }

afterEach(plannerProjects.removeAll)

test.each(fixtures)('matches INSPIRE derivation fixture $name', async (fixture) => {
  const files = Object.fromEntries(Object.entries(fixture.files).map(([path, hash]) => [path, documents[hash] ?? '']))
  const root = await plannerProjects.create(files)
  const result = Bun.spawnSync([process.execPath, cli, ...fixture.expect.args], { cwd: root, env: environment })
  const stdout = result.stdout.toString()
  expect(result.exitCode, result.stderr.toString()).toBe(fixture.expect.exit)
  const contract = stdout ? JSON.parse(stdout) as UnitContract : undefined
  if (fixture.contract) expect(contract).toEqual(fixture.contract)
  for (const assertion of fixture.expect.stdout_jq ?? []) {
    expect(assertFixture(contract, assertion.expr), assertion.expr).toBe(assertion.equals)
  }
  for (const forbidden of fixture.expect.forbidden ?? []) expect(`${stdout}${result.stderr.toString()}`).not.toContain(forbidden)
})

test('fingerprints remain unchanged when ordinals and whitespace change', async () => {
  const contracts: UnitContract[] = []
  for (const name of ['fingerprint-twin-a', 'fingerprint-twin-b']) {
    const fixture = fixtures.find((fixture) => fixture.name === name)
    if (!fixture) throw new Error(`Missing fixture ${name}`)
    const root = await plannerProjects.create(Object.fromEntries(Object.entries(fixture.files).map(([path, hash]) => [path, documents[hash] ?? ''])))
    contracts.push(deriveContract(root, 'action', 'auth.user.create', false, environment))
  }
  expect(contracts[0]?.claims ?? []).toEqual(contracts[1]?.claims ?? [])
})

function assertFixture(contract: UnitContract | undefined, expression: string): string {
  if (expression === '.') return contract === undefined ? '' : JSON.stringify(contract)
  if (expression === '[.refused[].class] | unique | join(",")') return [...new Set(contract?.refused?.map((refusal) => refusal.class))].sort().join(',')
  if (expression.startsWith('has(')) return String(Object.hasOwn(contract ?? {}, JSON.parse(expression.slice(4, -1)) as string))
  if (expression === '.refused | length') return String(contract?.refused?.length ?? 0)
  if (expression === '.requires | length') return String(contract?.requires?.length ?? 0)
  if (expression.startsWith('[.requires[]')) return contract?.requires?.map((requirement) => `${requirement.kind}:${requirement.id}:${String(requirement.ordering)}`).join(',') ?? ''
  if (expression.startsWith('[.refused[] | select')) {
    const pattern = expression.match(/test\((".*?")\)/)?.[1] ?? '""'
    return String(contract?.refused?.filter((refusal) => new RegExp(JSON.parse(pattern) as string).test(refusal.message)).length ?? 0)
  }
  if (expression.startsWith('[.claims[].id | select')) {
    const pattern = expression.match(/test\((".*?")\)/)?.[1] ?? '""'
    return String(contract?.claims?.filter((claim) => new RegExp(JSON.parse(pattern) as string).test(claim.id)).length ?? 0)
  }
  if (expression.startsWith('[.regions')) {
    const regions = contract?.regions as { region: string, fill: string, accepts: string }[]
    if (expression.includes('join')) return regions.map((region) => region.region).join(',')
    const key = expression.includes('| .fill]') ? 'fill' : 'accepts'
    return JSON.stringify(regions.filter((region) => region.region === 'status').map((region) => region[key]), null, 2)
  }
  const [path = '', operation] = expression.split(' | ')
  let value: unknown = contract
  for (const segment of path.replaceAll('[', '.').replaceAll(']', '').split('.').filter(Boolean)) {
    value = value !== null && typeof value === 'object' ? (value as Record<string, unknown>)[segment] : undefined
  }
  if (operation?.startsWith('test(')) return String(new RegExp(JSON.parse(operation.slice(5, -1)) as string).test(String(value)))
  return String(value)
}
