import { afterEach, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { deriveContract } from '@/contracts/derive-contract'
import { sectionFormat } from '@/contracts/section-format'
import { sectionIds } from '@/contracts/section-ids'
import type { UnitContract } from '@/interfaces/unit-contract'
import type { UnitKind } from '@/types/unit-kind'

import { plannerProjects } from './create-planner-project'

interface Fixture {
  name: string
  files: Record<string, string>
  expect: { exit: number, args: string[] }
}

const fixtureRoot = resolve(import.meta.dir, 'fixtures/derive-contract')
const fixtures = JSON.parse(readFileSync(resolve(fixtureRoot, 'cases.json'), 'utf8')) as Fixture[]
const documents = JSON.parse(readFileSync(resolve(fixtureRoot, 'documents.json'), 'utf8')) as Record<string, string>
const environment = { SDD_KB_ROOT: 'spec/kb', SDD_SPEC_ROOT: 'spec/kb/01_spec' }

const spanish: Record<string, string> = {
  Purpose: 'Propósito',
  Rationale: 'Justificación',
  Invariants: 'Invariantes',
  Fields: 'Campos',
  'Touched by': 'Tocada por',
  Inputs: 'Entradas',
  Outputs: 'Salidas',
  Entities: 'Entidades',
  Preconditions: 'Precondiciones',
  Behavior: 'Comportamiento',
  Postconditions: 'Postcondiciones',
  Errors: 'Errores',
  Bindings: 'Enlaces',
  Parameters: 'Parámetros',
  Data: 'Datos',
  Dispatches: 'Envíos',
  Navigation: 'Navegación',
  States: 'Estados',
}

const cases = ['canonical-entity', 'canonical-action', 'binding-guarded-action', 'canonical-screen', 'screen-parameters', 'state-anchored-on-parameter', 'clean-component', 'clean-pattern', 'clean-layout']

afterEach(plannerProjects.removeAll)

test.each(cases)('%s derives the same contract with keyed headings and Spanish labels', async (name) => {
  const fixture = findFixture(name)
  const english = await derive(fixture, (text) => text)
  const keyed = await derive(fixture, (text, format) => rewriteHeadings(text, format, (row) => `${row.id}: ${spanish[row.name] ?? `Sección ${row.id}`}`))
  expect(english.refused).toBeUndefined()
  expect(keyed).toEqual(english)
})

test.each(cases)('%s derives the same contract with legacy labelled headings', async (name) => {
  const fixture = findFixture(name)
  const english = await derive(fixture, (text) => text)
  const labelled = await derive(fixture, (text, format) => rewriteHeadings(text, format, (row) => `${row.name}: ${spanish[row.name] ?? 'Etiqueta'}`))
  expect(labelled).toEqual(english)
})

test.each(cases)('%s derives the same contract with translated table headers', async (name) => {
  const fixture = findFixture(name)
  const english = await derive(fixture, (text) => text)
  const translated = await derive(fixture, (text) => rewriteTableHeaders(text))
  expect(translated).toEqual(english)
})

test('a section id from another format does not read as the section', async () => {
  const fixture = findFixture('canonical-entity')
  const contract = await derive(fixture, (text, format) => rewriteHeadings(text, format, (row) => row.id === 'ENT4' ? 'ACT4: Campos' : `${row.id}: ${spanish[row.name] ?? ''}`))
  const messages = contract.refused?.map((refusal) => refusal.message) ?? []
  expect(messages).toContain('DR-D1: entity missing required section(s): Fields')
})

test('a keyed heading carries an id that is not in the table', async () => {
  const fixture = findFixture('canonical-entity')
  const contract = await derive(fixture, (text, format) => rewriteHeadings(text, format, (row) => row.id === 'ENT4' ? 'ENT99: Campos' : `${row.id}: ${spanish[row.name] ?? ''}`))
  const messages = contract.refused?.map((refusal) => refusal.message) ?? []
  expect(messages).toContain('DR-D1: entity missing required section(s): Fields')
})

function findFixture(name: string): Fixture {
  const fixture = fixtures.find((candidate) => candidate.name === name)
  if (fixture === undefined) throw new Error(`Missing fixture ${name}`)
  return fixture
}

async function derive(fixture: Fixture, rewrite: (text: string, format: string) => string): Promise<UnitContract> {
  const files: Record<string, string> = {}
  for (const [path, hash] of Object.entries(fixture.files)) {
    const text = documents[hash] ?? ''
    const format = path.startsWith('spec/') ? sectionFormat(path) : undefined
    files[path] = format === undefined ? text : rewrite(text, format)
  }
  const root = await plannerProjects.create(files)
  const [kind = '', target = ''] = fixture.expect.args
  return deriveContract(root, kind as UnitKind, target, false, environment)
}

function rewriteHeadings(text: string, format: string, heading: (row: { id: string, name: string }) => string): string {
  let parent = ''
  let fence = false
  return text.split('\n').map((line) => {
    if (/^ {0,3}(`{3,}|~{3,})/.test(line)) fence = !fence
    if (fence) return line
    const match = /^(#{2,3}) (.+?)\s*$/.exec(line)
    if (match === null) return line
    const level = match[1] ?? ''
    const name = match[2] ?? ''
    const rowParent = level === '##' ? '' : parent
    if (level === '##') parent = name
    const row = sectionIds.find((candidate) => candidate.format === format && candidate.parent === rowParent && candidate.name === name)
    return row === undefined ? line : `${level} ${heading(row)}`
  }).join('\n')
}

function rewriteTableHeaders(text: string): string {
  const lines = text.split('\n')
  return lines.map((line, index) => {
    const isHeader = line.startsWith('|') && /^\|\s*:?-{3,}/.test(lines[index + 1] ?? '')
    if (!isHeader) return line
    const cells = line.replace(/^\|\s*|\s*\|$/g, '').split(/\s*\|\s*/)
    return `| ${cells.map((_, column) => `Columna ${String(column + 1)}`).join(' | ')} |`
  }).join('\n')
}
