import { afterEach, expect, test } from 'bun:test'
import { resolve } from 'node:path'

import { plannerProjects } from './create-planner-project'

afterEach(plannerProjects.removeAll)

const entry = resolve(import.meta.dir, '../src/deriver.ts')

const run = (root: string, args: string[], env: Record<string, string> = {}): { exitCode: number, text: string, error: string } => {
  const result = Bun.spawnSync([process.execPath, entry, 'project', 'features', ...args], { cwd: root, env: { PATH: process.env.PATH, ...env } })
  return { exitCode: result.exitCode, text: result.stdout.toString(), error: result.stderr.toString() }
}

const json = (root: string, ...args: string[]): unknown => JSON.parse(run(root, args).text)

const feature = (id: string, title: string, lines: string): string => `# ${id}: ${title}\n\n${lines}\n\n## UC7: Acceptance criteria\n- [ ] AC-1: Something holds.\n`

const spec = 'inspire_kb/01_spec'
const signIn = `${spec}/_modules/accounts/_features/ACC-01.feature.md`
const signOut = `${spec}/_modules/accounts/_features/ACC-02.feature.md`
const report = `${spec}/_modules/billing/_features/BIL-01.feature.md`

const kb = (): Record<string, string> => ({
  [report]: feature('BIL-01', 'Monthly invoice report', '**State:** 🟡 Planned\n**Priority:** Important'),
  [signOut]: feature('ACC-02', 'Sign out', '**Priority:** Nice-to-have'),
  [signIn]: feature('ACC-01', 'Sign in', '**State:** 🔵 In progress\n**Priority:** Core'),
  [`${spec}/_migration/unplaced/ACC-99.feature.md`]: feature('ACC-99', 'Set aside by migrate', '**Priority:** Core'),
  [`${spec}/_modules/accounts/_features/feature.template.md`]: feature('XXX-00', 'Template', '**Priority:** Core'),
  [`${spec}/_modules/accounts/accounts.module.md`]: '# Accounts\n',
})

test('T6/AC-3 with no text it lists every feature of the spec with id, title, priority and state, by id', async () => {
  const root = await plannerProjects.create(kb())
  expect(json(root)).toEqual([
    { id: 'ACC-01', title: 'Sign in', path: signIn, priority: 'Core', state: '🔵 In progress' },
    { id: 'ACC-02', title: 'Sign out', path: signOut, priority: 'Nice-to-have', state: null },
    { id: 'BIL-01', title: 'Monthly invoice report', path: report, priority: 'Important', state: '🟡 Planned' },
  ])
})

test('T6/AC-3 a text finds the features whose id or title holds it, in any case', async () => {
  const root = await plannerProjects.create(kb())
  const ids = (...args: string[]): string[] => (json(root, ...args) as { id: string }[]).map((summary) => summary.id)
  expect(ids('acc-0')).toEqual(['ACC-01', 'ACC-02'])
  expect(ids('SIGN')).toEqual(['ACC-01', 'ACC-02'])
  expect(ids('invoice')).toEqual(['BIL-01'])
  expect(ids('monthly', 'INVOICE')).toEqual(['BIL-01'])
  expect(ids('in')).toEqual(['ACC-01', 'BIL-01'])
})

test('T6/AC-3 the features set aside under _migration/ and the templates are not listed', async () => {
  const root = await plannerProjects.create(kb())
  expect(json(root, 'migrate')).toEqual([])
  expect(json(root, 'template')).toEqual([])
  expect((json(root) as { path: string }[]).some((summary) => summary.path.includes('_migration') || summary.path.endsWith('.template.md'))).toBe(false)
})

test('T6/AC-3 --lines prints one line per feature, and none when no feature matches, exit 0', async () => {
  const root = await plannerProjects.create(kb())
  expect(run(root, ['--lines'])).toEqual({
    exitCode: 0,
    text: 'ACC-01  Sign in  [Core]  🔵 In progress\nACC-02  Sign out  [Nice-to-have]  none\nBIL-01  Monthly invoice report  [Important]  🟡 Planned\n',
    error: '',
  })
  expect(run(root, ['--lines', 'nothing like it'])).toEqual({ exitCode: 0, text: '', error: '' })
  expect(run(root, ['nothing like it'])).toEqual({ exitCode: 0, text: '[]\n', error: '' })
})

test('T6/AC-3 SDD_SPEC_ROOT moves the spec, and a spec root that is no directory exits 5', async () => {
  const root = await plannerProjects.create({ 'docs/spec/_modules/m/_features/M-01.feature.md': feature('M-01', 'Moved', '**Priority:** Core') })
  expect(JSON.parse(run(root, [], { SDD_SPEC_ROOT: 'docs/spec' }).text)).toEqual([
    { id: 'M-01', title: 'Moved', path: 'docs/spec/_modules/m/_features/M-01.feature.md', priority: 'Core', state: null },
  ])
  const missing = run(root, [])
  expect(missing.exitCode).toBe(5)
  expect(missing.text).toBe('')
  expect(missing.error).toContain('inspire_kb/01_spec')
})
