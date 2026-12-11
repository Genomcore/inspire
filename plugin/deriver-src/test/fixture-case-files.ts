import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const fixtureRoot = resolve(import.meta.dir, 'fixtures/derive-contract')

export function fixtureCaseFiles(name: string): Record<string, string> {
  const cases = JSON.parse(readFileSync(resolve(fixtureRoot, 'cases.json'), 'utf8')) as { name: string, files: Record<string, string> }[]
  const documents = JSON.parse(readFileSync(resolve(fixtureRoot, 'documents.json'), 'utf8')) as Record<string, string>
  const fixture = cases.find((candidate) => candidate.name === name)
  if (fixture === undefined) throw new Error(`Missing fixture ${name}`)
  return Object.fromEntries(Object.entries(fixture.files).map(([path, hash]) => [path, documents[hash] ?? '']))
}
