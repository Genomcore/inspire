import { afterEach, expect, test } from 'bun:test'
import { resolve } from 'node:path'

import { plannerProjects } from './create-planner-project'
import { nativeProjectFiles } from './native-project-files'

afterEach(plannerProjects.removeAll)

const entry = resolve(import.meta.dir, '../src/deriver.ts')

const run = (root: string, ...args: string[]): { exitCode: number, output: unknown } => {
  const result = Bun.spawnSync([process.execPath, entry, 'project', ...args], { cwd: root, env: { PATH: process.env.PATH } })
  const text = result.stdout.toString()
  return { exitCode: result.exitCode, output: text === '' ? undefined : JSON.parse(text) }
}

test('frontier lists the accepted units, and every unit with --all', async () => {
  const root = await plannerProjects.create({ ...nativeProjectFiles(), 'inspire_kb/01_spec/_modules/auth/_domain/draft/draft.entity.md': '---\nid: auth::draft\nlifecycle: draft\n---\n' })
  const accepted = run(root, 'frontier').output as { kind: string, path: string }[]
  const all = run(root, 'frontier', '--all').output as { kind: string, path: string }[]
  expect(accepted.length).toBeGreaterThan(0)
  expect(accepted.some((unit) => unit.path.endsWith('draft.entity.md'))).toBe(false)
  expect(all.length).toBe(accepted.length + 1)
  expect(all).toContainEqual({ kind: 'entity', path: 'inspire_kb/01_spec/_modules/auth/_domain/draft/draft.entity.md' })
})

test('stack gives the source root and the datastores of stack.md, and says when there is none', async () => {
  const root = await plannerProjects.create({ 'inspire_kb/00_bootstrap/stack.md': '---\nsource_root: app\ndatastores:\n  main: postgres\n---\n# Stack\n' })
  expect(run(root, 'stack').output).toEqual({ found: true, sourceRoot: 'app', datastores: { main: 'postgres' }, defaultDatastore: 'main' })
  const empty = await plannerProjects.create({ 'README.md': '' })
  expect(run(empty, 'stack').output).toEqual({ found: false, sourceRoot: null, datastores: {}, defaultDatastore: '' })
})

test('wikilinks and link-problems name the files of the KB that hold a wikilink or a broken link', async () => {
  const root = await plannerProjects.create({
    'inspire_kb/01_spec/_adr/a.adr.md': 'See [[adr-b]] and `[[code]]`.\n',
    'inspire_kb/01_spec/_adr/b.adr.md': 'See [a](a.adr.md) and [gone](gone.adr.md).\n',
  })
  expect(run(root, 'wikilinks').output).toEqual(['inspire_kb/01_spec/_adr/a.adr.md'])
  expect(run(root, 'link-problems').output).toEqual([
    'inspire_kb/01_spec/_adr/a.adr.md holds a wikilink',
    'inspire_kb/01_spec/_adr/b.adr.md links to inspire_kb/01_spec/_adr/gone.adr.md, which does not exist',
  ])
})

test('documents gives the frontmatter and each section of every file, a fenced heading left inside its section', async () => {
  const root = await plannerProjects.create({ 'SKILL.md': '---\nname: x\nstack: nestjs\n---\n# X\n\n## Bindings\n\nrow\n\n```\n## Not a section\n```\n\n## Other\n\ntext\n' })
  await Bun.write(`${root}/plain.md`, 'no frontmatter\n')
  expect(run(root, 'documents', 'SKILL.md', 'plain.md').output).toEqual([
    { metadata: { name: 'x', stack: 'nestjs' }, sections: [{ name: 'Bindings', text: '\nrow\n\n```\n## Not a section\n```\n' }, { name: 'Other', text: '\ntext\n' }] },
    { metadata: {}, sections: [] },
  ])
})

test('stack-skills selects the skills whose stack is a profile, or the language such a skill names', async () => {
  const skill = (stack: string, language = '') => `---\nstack: ${stack}\n${language === '' ? '' : `language: ${language}\n`}---\n`
  const sources = { stack: '---\nprofiles: [nestjs]\n---\n', skills: { 'a/SKILL.md': skill('nestjs', 'typescript'), 'b/SKILL.md': skill('typescript'), 'c/SKILL.md': skill('react') } }
  const root = await plannerProjects.create({ 'sources.json': JSON.stringify(sources) })
  expect(run(root, 'stack-skills', 'sources.json').output).toEqual(['a/SKILL.md', 'b/SKILL.md'])
  await Bun.write(`${root}/none.json`, JSON.stringify({ stack: null, skills: sources.skills }))
  expect(run(root, 'stack-skills', 'none.json').output).toEqual([])
})

test('layer-profiles gives the stack ids of each layer, and a wrong call is a usage error', async () => {
  const root = await plannerProjects.create(nativeProjectFiles())
  const profiles = run(root, 'layer-profiles').output as Record<string, unknown>
  expect(Object.keys(profiles).sort()).toEqual(['backend', 'bundles', 'databaseStacks', 'faces', 'frontend'])
  expect(run(root, 'frontier', '--other').exitCode).toBe(2)
  expect(run(root, 'nothing').exitCode).toBe(2)
})
